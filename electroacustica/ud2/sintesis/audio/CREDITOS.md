# Créditos y licencias de las grabaciones · Síntesis (UD2)

Las muestras instrumentales (no las respuestas impulsionales) se han recortado (silencio inicial y duración), pasado a mono, normalizado por pico a −3 dBFS y codificado en MP3 a 112-128 kbit/s. No se ha aplicado compresión de dinámica, para conservar su envolvente natural.

## Piano (`piano/`)
- Origen: Salamander Grand Piano V3, de Alexander Holm. Versión SFZ de sfzinstruments: https://github.com/sfzinstruments/SalamanderGrandPiano (archivo original: https://archive.org/details/SalamanderGrandPianoV3).
- Licencia: Creative Commons Reconocimiento 3.0 (CC BY 3.0). Requiere atribución.
- Archivos usados: capa de velocidad 10 de las notas C3, D#3, F#3, A3, C4, D#4, F#4, A4 y C5 (`C3v10.flac` … `C5v10.flac`). Duración recortada a 5 s con fundido final de 0,4 s.

## Violín (`violin/`)
- Origen: VS Chamber Orchestra: Community Edition (VSCO 2 CE), de Versilian Studios (grabación de Sam Gossner y Simon Dalzell). https://github.com/sgossner/VSCO-2-CE · https://versilian-studios.com/vsco-community/
- Licencia: CC0 1.0 (dominio público).
- Archivos usados: `Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_{G3,A3,C4,E4,G4,A4,C5,E5,G5}_f.wav`. Duración recortada a 4,5 s con fundido final de 0,4 s.

## Caja (`caja/`)
- Origen: VSCO 2 CE (ver arriba). Licencia CC0 1.0.
- Archivos usados: `Percussion/Snare2-HitNS_v1_rr1_Sum.wav` (golpe1), `Snare2-HitNS_v3_rr1_Sum.wav` (golpe2), `Snare2-HitNS_v5_rr1_Sum.wav` (golpe3), `Snare2-HitNS_v5_rr2_Sum.wav` (golpe4).

Licencias comprobadas el 18/12/2026 en los archivos LICENSE de cada repositorio (CC BY 3.0 en Salamander, CC0 1.0 en VSCO 2 CE).

## Batería (`bateria/`)
- Origen: Gogodze Phu Vol II, de Karoryfer Samples (Karoryfer Lecolds, 2018). https://github.com/sfzinstruments/karoryfer.gogodze-phu-vol-ii
- Licencia: CC0 1.0 (archivo LICENSE del repositorio). El readme indica uso libre comercial y no comercial.
- Micrófono frontal (`Samples/front_mic`). Bombo `ks_vl5`, caja `sc_vl5`, aro (baqueta cruzada) `ss_vl3`, charles cerrado `hc_vl3`, abierto `ho_vl3`, pie `hf_vl2`, toms `th_vl4`, `tm_vl4`, `tl_vl4`; todos los golpes alternativos (rr1-rr4) de esa intensidad.
- Cada pieza se normaliza con una ganancia común a sus golpes (pico −3 dBFS); el charles abierto se recorta a 2,5 s.

## Percusión (`percusion/`)
- Origen: Versilian Community Sample Library (VCSL), Versilian Studios. https://github.com/sgossner/VCSL · Licencia CC0 1.0.
- Shaker: `Shaker, Small/Mid_ShakerHighFaster_{Down,Up}_rr{1,2}`. Claves: `Claves1_Hit_v{2,3}_rr1_Mid`. Cencerro: `Cowbell1_Hit_v3_rr1_Mid`, `Cowbell1_Normal_v3_rr1_Mid`. Pandereta: `Tamb1_Hit_v{1,2}_rr1_Mid`.

## Piano eléctrico Rhodes (`rhodes/`)
- Origen: jRhodes3d, Rhodes Mark I Stage 73 de 1977 grabado por Jeffrey Learman. https://github.com/sfzinstruments/jlearman.jRhodes3d
- Licencia de las muestras: CC BY 4.0 (hay que citar al autor; este archivo y la interfaz lo citan). Versión mono, capa 3 (notas E2-F4) y capa 4 (B4, E5, A5). Recortadas a 4 s con fundido.

## Contrabajo (`contrabajo/`)
- Origen: contrabajo Otto Rubner de 1958, tocado y mapeado por D. Smolken. https://github.com/sfzinstruments/dsmolken.double-bass · Licencia CC0 1.0.
- Pizzicato, intensidad media (`pizz_*_ma`): C1, Eb1, G1, Bb1, D2, F2, A2, C3, E3, G3. Afinación comprobada en G1 (49 Hz) y A2 (110 Hz). Recortadas a 3 s.

Licencias de esta ampliación comprobadas el 18/12/2026 en los archivos LICENSE de cada repositorio.


## Muelle físico (`muelle/akg-bx20e1-01.flac`)
- Origen: `BX20E1 01.wav`, de Hopkins IR Library (2012), grabación de la unidad analógica de muelles AKG BX20E1, por recordinghopkins / Hopkins Media Services. Descarga del paquete original: https://hopkinsmedia.services/ir
- Ficha de la misma captura (4,821 s, estéreo, 48 kHz, 24 bits): https://freesound.org/people/recordinghopkins/sounds/175301/
- Licencia: Creative Commons Reconocimiento 4.0 (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/ . Comprobada el 25/12/2026 en la web del autor y en la ficha de Freesound.
- Conversión WAV a FLAC sin pérdidas, sin recortar, normalizar, mezclar a mono ni comprimir la dinámica. Se conserva la respuesta estéreo original. El DSP adapta la frecuencia de muestreo al contexto cuando es necesario.
- Si el archivo no se puede cargar o decodificar, se utiliza una respuesta impulsional sintética original, no una grabación de muelles físicos.

## Sirena acústica (`percusion/sirena/`)
- Origen: Versilian Community Sample Library (VCSL), Versilian Studios, `Aerophones/Free Aerophones/Siren/Main_SirenWhistle-002.wav` y `Main_SirenWhistle-005.wav` (g1 y g2). https://github.com/sgossner/VCSL
- Licencia: CC0 1.0, comprobada en https://github.com/sgossner/VCSL/blob/master/LICENSE el 25/12/2026.
- Conversión a mono, 44,1 kHz, ganancia común de +22,62 dB y MP3 a 128 kbit/s. No se ha modificado la duración ni aplicado compresión de dinámica. Grabación alternativa preparada para el catálogo; la sirena electrónica del motor permanece como instrumento distinto.

## Bajo eléctrico (`bajo/`)
- Origen: Swagbass, Karoryfer Samples (bajo eléctrico con cuerdas planas afinado en La), repositorio https://github.com/sfzinstruments/karoryfer.swagbass, archivos `notes/<nota>_f_rr1.wav` (c2, eb2, gb2, a2, c3, eb3, gb3, a3, c4; en la nomenclatura del paquete la octava va una por encima de la científica: c2 = Do1).
- Licencia: CC0 1.0, comprobada en el archivo LICENSE del repositorio el 25/12/2026.
- Afinación medida aquí: Do1 33,1 Hz, La1 55,4 Hz, La2 110,6 Hz.
- Recorte del silencio inicial, 3,2 s con desvanecimiento final de 0,5 s, mono, 44,1 kHz, ganancia común de +3,72 dB (pico del grupo −3 dBFS) y MP3 a 128 kbit/s. Sin compresión de dinámica.
