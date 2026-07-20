# 🧾 Generador de Boleta & QR — Zen-Aku

Aplicación web estática que simula la generación de boletas de venta electrónica y sus códigos QR para tiendas peruanas (Tottus, Sodimac, Falabella, Ripley, Metro).

> ⚠️ **Solo para uso educativo / de simulación.** No emite documentos tributarios válidos ante SUNAT.

---

## 🚀 Demo en GitHub Pages

**URL:** `https://TU_USUARIO.github.io/TU_REPOSITORIO/`

---

## 🛠️ Tecnologías

| Capa | Tecnología |
|------|-----------|
| Estructura | HTML5 |
| Estilos | CSS3 (sin frameworks externos) |
| Lógica | JavaScript ES2020 (sin bundler) |
| QR | [qrcode.js](https://github.com/davidshimjs/qrcodejs) (CDN) |
| PDF | [jsPDF](https://github.com/parallax/jsPDF) (CDN) |
| Persistencia | `localStorage` (equivale al `contadores.json` del original Python) |

---

## 📋 Funcionalidades

- ✅ Selección de tienda (Tottus, Sodimac, Falabella, Ripley, **Metro**)
- ✅ Cálculo automático del IGV (18%)
- ✅ Inclusión opcional del DNI del cliente
- ✅ Generación del código QR con la cadena exacta del original Python
- ✅ Vista previa de la boleta térmica (papel 56mm)
- ✅ Descarga del QR como imagen PNG
- ✅ Impresión / descarga de la boleta como PDF
- ✅ Contadores correlativos persistentes (localStorage)
- ✅ Validación de todos los campos
- ✅ Diseño responsive (computadoras y móviles)
- ✅ Botón para copiar la cadena QR al portapapeles

---

## 📦 Formato del QR

La cadena codificada dentro del QR sigue exactamente el mismo formato del código Python original:

```
RUC|tipo_doc|boleta_code|correlativo|igv|total|fecha|flag_dni|dni|cripto|
```

**Ejemplo real:**
```
20109072177|03|B793|01669008|18.00|118.00|2025-01-15|1|12345678|ABC123...==|
```

---

## 🏬 Tiendas configuradas

| Tienda | RUC | Boleta Inicial | Correlativo Inicial |
|--------|-----|---------------|---------------------|
| Tottus | 20508565934 | BV55 | 74351 |
| Sodimac | 20112273922 | B751 | 304648 |
| Falabella | 20547836473 | BA46 | 53173 |
| Ripley | 20337564373 | BVN22 | 22076 |
| Metro | 20109072177 | B793 | 1669008 |

---

## 🌐 Cómo publicar en GitHub Pages

### Opción A — Repositorio completo como página

1. Crea un repositorio en GitHub (ej: `boleta-qr`)
2. Sube los archivos: `index.html`, `styles.css`, `script.js`, `logo-boleta.png`
3. Ve a **Settings → Pages**
4. En **Source** selecciona `Deploy from a branch`
5. Branch: `main` / Folder: `/ (root)`
6. Guarda y espera ~2 minutos
7. Tu app estará en: `https://tu-usuario.github.io/boleta-qr/`

### Opción B — Repositorio de usuario (tu-usuario.github.io)

1. Crea un repositorio llamado exactamente `tu-usuario.github.io`
2. Sube los archivos directamente en la raíz
3. Accede en: `https://tu-usuario.github.io/`

---

## 📂 Estructura de archivos

```
/
├── index.html        # Estructura HTML principal
├── styles.css        # Estilos CSS3 completos
├── script.js         # Lógica JavaScript (equivalente al Python original)
├── logo-boleta.png   # Ícono de la aplicación
└── README.md         # Este archivo
```

---

## 🔄 Diferencias respecto al código Python original

| Función Python | Equivalente Web |
|---------------|-----------------|
| `contadores.json` | `localStorage` |
| `qrcode.make()` | `qrcode.js` (CDN) |
| `reportlab` PDF | `jsPDF` (CDN) |
| `os.startfile()` para imprimir | `window.open()` + `window.print()` |
| `secrets.token_bytes(20)` | `crypto.getRandomValues()` |
| `base64.b64encode()` | `btoa()` |
| `tkinter` GUI | HTML + CSS + JS |
| `DateEntry` mínima = hoy | `<input type="date" min="hoy">` |

---

## 📝 Notas técnicas

- **Sin dependencias instalables**: todo funciona vía CDN
- **Sin servidor**: 100% compatible con GitHub Pages
- **Los contadores persisten** entre sesiones en el mismo navegador (localStorage)
- **Para resetear contadores**: abre DevTools → Application → Local Storage → elimina la clave `boletaQR_contadores_v1`

---

*Programmed by Zen-Aku · 2025*
