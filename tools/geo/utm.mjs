// WGS 84, transverse Mercator (EPSG method 9807). Local x points east and z south.
const rad = Math.PI / 180
const f = 1 / 298.257223563, e = Math.sqrt(f * (2 - f)), n = f / (2 - f)
const scale = .9996 * 6378137 / (1 + n) * (1 + n**2 / 4 + n**4 / 64)
const forward = [
  n/2-2*n**2/3+5*n**3/16+41*n**4/180,
  13*n**2/48-3*n**3/5+557*n**4/1440,
  61*n**3/240-103*n**4/140,
  49561*n**4/161280,
]
const back = [
  n/2-2*n**2/3+37*n**3/96-n**4/360,
  n**2/48+n**3/15-437*n**4/1440,
  17*n**3/480-37*n**4/840,
  4397*n**4/161280,
]
const conformal = [
  2*n-2*n**2/3-2*n**3+116*n**4/45,
  7*n**2/3-8*n**3/5-227*n**4/45,
  56*n**3/15-136*n**4/35,
  4279*n**4/630,
]

export function utmNorth({ epsg, east, north }) {
  const zone = epsg - 32600
  if (!Number.isInteger(epsg) || zone < 1 || zone > 60) throw new RangeError('Serve un codice EPSG da 32601 a 32660')
  if (!Number.isFinite(east) || !Number.isFinite(north)) throw new RangeError('Origine UTM non valida')
  const meridian = 6 * zone - 183

  function localAt(latitude, longitude) {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
    if (latitude < 0 || latitude > 84 || Math.abs(longitude - meridian) > 3) return null
    const phi = latitude * rad, lambda = (longitude - meridian) * rad
    const q = Math.asinh(Math.tan(phi)) - e * Math.atanh(e * Math.sin(phi))
    const beta = Math.atan(Math.sinh(q))
    const eta = Math.atanh(Math.cos(beta) * Math.sin(lambda))
    const xi = Math.asin(Math.sin(beta) * Math.cosh(eta))
    let u = eta, v = xi
    forward.forEach((k, i) => {
      const m = 2 * (i + 1)
      u += k * Math.cos(m * xi) * Math.sinh(m * eta)
      v += k * Math.sin(m * xi) * Math.cosh(m * eta)
    })
    return { x: 500000 + scale * u - east, z: north - scale * v }
  }

  function gpsAt(x, z) {
    const xi = (north - z) / scale, eta = (x + east - 500000) / scale
    let u = eta, v = xi
    back.forEach((k, i) => {
      const m = 2 * (i + 1)
      v -= k * Math.sin(m * xi) * Math.cosh(m * eta)
      u -= k * Math.cos(m * xi) * Math.sinh(m * eta)
    })
    const chi = Math.asin(Math.sin(v) / Math.cosh(u))
    const latitude = chi + conformal.reduce((sum, k, i) => sum + k * Math.sin(2 * (i + 1) * chi), 0)
    return { latitude: latitude / rad, longitude: meridian + Math.atan2(Math.sinh(u), Math.cos(v)) / rad }
  }

  return { localAt, gpsAt }
}
