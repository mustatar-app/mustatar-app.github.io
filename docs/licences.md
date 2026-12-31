# What Mustatar uses that others made

## The sounds of nature (`snd/`)
Real recordings, prepared for the free program Blanket by its editor Porrumentzio, then cut, levelled and joined into
seamless loops for Mustatar. "CC BY" asks us to name the person who recorded it; Settings → Look shows the names too.

| File | What | Recorded by | Licence | Where |
|---|---|---|---|---|
| `rain.mp3` | Rain | alex36917 | CC BY | https://freesound.org/people/alex36917/sounds/524605/ |
| `thunder1.mp3`, `thunder2.mp3`, `thunder3.mp3` | Thunderstorm | digifishmusic | CC BY | https://freesound.org/people/digifishmusic/sounds/41739/ |
| `wind.mp3` | Wind | felix.blume | CC0 | https://freesound.org/people/felix.blume/sounds/217506/ |
| `birds.mp3` | Birds | kvgarlic | CC0 | https://freesound.org/people/kvgarlic/sounds/156826/ |
| `stream.mp3` | A stream | gluckose | CC0 | https://freesound.org/people/gluckose/sounds/333987/ |
| `night.mp3` | Crickets at night | Lisa Redfern | Public domain | https://soundbible.com/2083-Crickets-Chirping-At-Night.html |

## The hadiths (`data/hadith.json`)
Riyad as-Salihin of an-Nawawi (d. 676 AH): the text is in the public domain. Taken from the open list
https://github.com/AhmedBaset/hadith-json and checked against a printed edition; only the hadiths of al-Bukhari and
Muslim are kept, each compared with their own books (`tools/build_hadith.py`).
The English meanings (`data/hadith-en.json`) were written for Mustatar; no published translation was copied.

## The place in the living sky (`nat/`)
The mountains, the forest, the hill, the clouds, the Milky Way and the person were made for Mustatar in 3D with Blender
(`tools/nature/`); no outside photograph is used. What stands behind them:

- The person's body: the base body of MakeHuman, CC0 (no condition). The clothes are our own.
- The face of the moon: from the maps of NASA (public domain).
- `nat/stars.bin`, the places of the 5,044 brightest stars: from d3-celestial by Olaf Frohn, BSD-3-Clause:

> Copyright (c) 2015, Olaf Frohn
All rights reserved.
>
> Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:
>
> 1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
>
> 2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
>
> 3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.
>
> THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

## The writings of the clock (`vendor/fonts/clock-*.woff2`)
Small parts of Playfair Display, Comfortaa, Caveat, Bebas Neue, Amiri, Aref Ruqaa, Baloo Bhaijaan 2 and Reem Kufi, all under
the SIL Open Font License; renamed as it asks. The full text and the names: `vendor/fonts/CLOCK-OFL.txt`.

## The letters (`vendor/fonts/`)
All are free to use and to carry in an app (SIL Open Font Licence 1.1): Alexandria, Source Serif 4, Noto Naskh Arabic and Source Sans 3 (the letters of the PDF files, texts in `vendor/fonts/DOC-OFL.txt`), Inter, Vazirmatn, Amiri and Amiri Quran, and
Scheherazade New (its licence: `vendor/fonts/SCHEHERAZADE-OFL.txt`). Taken from the Fontsource packages.
