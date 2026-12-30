"""Colour in OKLCh, for the scripts that read, compare and assign the tints of the walls."""

import numpy as np

A = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
B = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]])
AI, BI = np.linalg.inv(A), np.linalg.inv(B)
CLASSI = ("bianco", "grigio", "crema", "rosato", "freddo", "giallo", "ocra", "arancio", "rosso", "verde", "azzurro")


def lineare(c):
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def esadecimale(c):
    c = np.clip(c, 0, 1)
    return "#" + "".join(f"{round(v * 255):02x}" for v in np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055))


def oklab(rgb):
    return np.cbrt(np.clip(rgb, 0, None) @ A.T) @ B.T


def lch(colore):
    """Lightness, chroma and hue in degrees, from a hexadecimal string or linear rgb."""
    if isinstance(colore, str):
        colore = lineare(np.array([int(colore[i:i + 2], 16) / 255 for i in (1, 3, 5)]))
    L, a, b = oklab(np.asarray(colore))
    return float(L), float(np.hypot(a, b)), float(np.degrees(np.arctan2(b, a)) % 360)


def da_lch(L, C, H):
    h = np.radians(H)
    return AI @ (BI @ np.array([L, C * np.cos(h), C * np.sin(h)])) ** 3


def classe(q):
    L, C, H = lch(q) if isinstance(q, str) else q
    if C < .022:
        return "bianco" if L > .82 else "grigio"
    if C < .045:
        return "crema" if 40 <= H < 115 else "freddo" if 115 <= H < 330 else "rosato"
    return ("rosso" if H >= 330 or H < 35 else "arancio" if H < 62 else "ocra" if H < 80 else "giallo" if H < 115
            else "verde" if H < 200 else "azzurro")
