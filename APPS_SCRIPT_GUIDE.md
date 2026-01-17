# Guía de Configuración - App Facturas

Para que esta aplicación funcione, necesitas configurar dos cosas: Google Apps Script (para guardar en Sheets) y una API Key de Gemini (para la inteligencia artificial).

## 1. Configurar Google Sheets y Apps Script

1. Abre tu hoja de cálculo en [Google Sheets](https://sheets.google.com).
2. Asegurate de tener los siguientes encabezados en la primera fila (Row 1):
   - A1: Invoice No
   - B1: Client
   - C1: Gallonage
   - D1: Price
   - E1: Freight
   - F1: Value
   - G1: Total
   - H1: Date
3. Ve al menú **Extensiones** > **Apps Script**.
4. Borra el código que aparece y pega el siguiente script:

```javascript
function doPost(e) {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    const data = JSON.parse(e.postData.contents);
    
    sheet.appendRow([
      data.invoiceNo, 
      data.client, 
      data.gallonage, 
      data.price, 
      data.freight, 
      data.value, 
      data.total, 
      new Date()
    ]);
    
    return ContentService.createTextOutput(JSON.stringify({status: 'success'}))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({status: 'error', message: err.toString()}))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
```

5. Haz clic en el icono de **Guardar** (Diskette).
6. Haz clic en el botón azul **Implementar** (Deploy) > **Nueva implementación** (New deployment).
7. Selecciona el tipo: **Aplicación web** (Web app).
8. Configuración IMPORTANTE:
   - **Descripción**: App Facturas v1
   - **Ejecutar como**: Yo (Me)
   - **Quién tiene acceso**: **Cualquiera** (Anyone) -> *Si no eliges esto, la app no podrá guardar los datos*.
9. Haz clic en **Implementar**.
10. Copia la **URL de la aplicación web** (Web App URL).

## 2. Configurar la App (Local)

1. En la carpeta del proyecto, crea un archivo llamado `.env.local` (puedes copiar `.env.local.example`).
2. Pega la URL que copiaste en el paso anterior:
   ```env
   APPS_SCRIPT_URL=https://script.google.com/macros/s/..../exec
   ```

## 3. Configurar Gemini (IA)

1. Ve a [Google AI Studio](https://aistudio.google.com/).
2. Haz clic en **Get API key**.
3. Crea una clave y cópiala.
4. Pégala en tu archivo `.env.local`:
   ```env
   GEMINI_API_KEY=tu_clave_aqui
   ```

## 4. Ejecutar

Instala las dependencias y corre el servidor:

```bash
npm install
npm run dev
```

Abre `http://localhost:3000` en tu navegador.
