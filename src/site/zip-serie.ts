type Group = { id: string; modo: string; edificio?: string; misure?: string; solo_verifica?: true; scatti: string[] }

export async function zipSeries(
  groups: Group[], read: (id: string, index: number) => Promise<{ photo: { id: string }; blob: Blob }>,
  signal?: AbortSignal,
) {
  const { Zip, ZipPassThrough, strToU8 } = await import('fflate')
  const parts: BlobPart[] = []
  const zip = new Zip((error, chunk) => {
    if (error) throw error
    parts.push(chunk as Uint8Array<ArrayBuffer>)
  })
  function add(name: string, data: Uint8Array) {
    const file = new ZipPassThrough(name)
    zip.add(file)
    file.push(data, true)
  }
  for (const { scatti, ...metadata } of groups) {
    const { id } = metadata
    const foto = []
    for (const [index, shot] of scatti.entries()) {
      signal?.throwIfAborted()
      const { photo, blob } = await read(shot, index)
      const file = shot + '.jpg'
      foto.push({ ...photo, file })
      add(id + '/' + file, new Uint8Array(await blob.arrayBuffer()))
    }
    add(id + '/serie.json', strToU8(JSON.stringify({ ...metadata, foto }, null, 2)))
  }
  signal?.throwIfAborted()
  zip.end()
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(parts, { type: 'application/zip' }))
  link.download = 'cosenza3d-serie.zip'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
