'use client';

import { useState, useRef, useEffect, ChangeEvent } from 'react';

interface InvoiceData {
  invoiceNo: string;
  client: string;
  invoiceDate: string;
  dueDate: string;
  gallonage: string;
  price: string;
  freight: string;
  value: string;
  total: string;
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<InvoiceData | null>(null);
  const [status, setStatus] = useState<string>('');
  const [showSettings, setShowSettings] = useState(false);

  // Configuration State
  const [config, setConfig] = useState({
    scriptUrl: '',
    apiKey: ''
  });

  useEffect(() => {
    // Load config from localStorage on startup, or fallback to env vars
    const savedUrl = localStorage.getItem('apps_script_url') || process.env.NEXT_PUBLIC_APPS_SCRIPT_URL || '';
    const savedKey = localStorage.getItem('gemini_api_key') || '';
    setConfig({ scriptUrl: savedUrl, apiKey: savedKey });
  }, []);

  const saveConfig = () => {
    localStorage.setItem('apps_script_url', config.scriptUrl);
    localStorage.setItem('gemini_api_key', config.apiKey);
    setShowSettings(false);
    setStatus('Configuration saved!');
    setTimeout(() => setStatus(''), 3000);
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setPreview(URL.createObjectURL(selectedFile));
      setData(null);
      setStatus('');
    }
  };

  const processInvoice = async () => {
    if (!file) return;

    // Check configuration
    if (!config.apiKey) {
      setStatus('Please configure the Gemini API Key first (click the settings icon).');
      setShowSettings(true);
      return;
    }

    setLoading(true);
    setStatus('Analyzing image with AI...');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/process', {
        method: 'POST',
        headers: {
          'x-gemini-key': config.apiKey
        },
        body: formData,
      });

      let result;
      try {
        result = await response.json();
      } catch (e) {
        // If JSON parsing fails, fall back to generic error, but try to get text
        const text = await response.text().catch(() => '');
        throw new Error(`Failed to process image: ${response.status} ${text}`);
      }

      if (!response.ok) {
        throw new Error(result.error || `Failed to process image (${response.status})`);
      }

      if (result.error) {
        throw new Error(result.error);
      }

      setData(result.data);
      setStatus('Data extracted successfully. Please verify.');
    } catch (err: any) {
      console.error(err);
      setStatus(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const saveToSheets = async () => {
    if (!data) return;

    // Check configuration
    if (!config.scriptUrl) {
      setStatus('Please configure the Google Apps Script URL first (click the settings icon).');
      setShowSettings(true);
      return;
    }

    setLoading(true);
    setStatus('Saving to Google Sheets...');

    try {
      const response = await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: data,
          scriptUrl: config.scriptUrl
        }),
      });

      const result = await response.json();
      if (result.success) {
        setStatus('Success! Invoice saved to "Copia de CONTROL DISTRIBUIDORA".');
      } else {
        throw new Error(result.error || 'Failed to save');
      }
    } catch (err: any) {
      console.error(err);
      setStatus(`Error saving to sheet: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (data) {
      const { name, value } = e.target;
      let newData = { ...data, [name]: value };

      // Helper to parse numbers (remove commas, currency symbols)
      const parseNum = (val: string) => {
        if (!val) return 0;
        return parseFloat(val.replace(/[$,]/g, '')) || 0;
      };

      // Auto-calculate logic
      if (name === 'gallonage' || name === 'price') {
        const gal = name === 'gallonage' ? parseNum(value) : parseNum(data.gallonage);
        const pr = name === 'price' ? parseNum(value) : parseNum(data.price);

        if (gal && pr) {
          const calculatedValue = Math.round(gal * pr); // Assuming integer currency for COP, or 2 decimals
          newData.value = calculatedValue.toString();

          // Also update Total
          const fr = parseNum(data.freight);
          newData.total = (calculatedValue + fr).toString();
        }
      }

      if (name === 'freight') {
        const val = parseNum(data.value);
        const fr = parseNum(value);
        newData.total = (val + fr).toString();
      }

      if (name === 'value') {
        const val = parseNum(value);
        const fr = parseNum(data.freight);
        newData.total = (val + fr).toString();

        // Reverse calculate Price if Gallonage exists
        const gal = parseNum(data.gallonage);
        if (gal > 0) {
          // Price = Value / Gallonage
          const newPrice = Math.round(val / gal);
          newData.price = newPrice.toString();
        }
      }

      setData(newData);
    }
  };

  return (
    <main style={{ maxWidth: '800px', margin: '0 auto', padding: '24px', position: 'relative' }}>

      {/* Settings Button */}
      <button
        onClick={() => setShowSettings(!showSettings)}
        style={{
          position: 'absolute',
          top: '24px',
          right: '24px',
          background: 'transparent',
          border: 'none',
          color: '#94a3b8',
          cursor: 'pointer'
        }}
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.47a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.39a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"></path>
          <circle cx="12" cy="12" r="3"></circle>
        </svg>
      </button>

      {/* Settings Modal */}
      {showSettings && (
        <div className="glass-card" style={{ marginBottom: '24px', padding: '24px', border: '1px solid #38bdf8' }}>
          <h2 style={{ fontSize: '1.2rem', marginBottom: '16px', color: '#f8fafc' }}>⚙️ Configuration</h2>

          <div className="input-group">
            <label className="input-label">Gemini API Key (Google AI)</label>
            <input
              type="password"
              className="text-input"
              placeholder="Enter your API Key..."
              value={config.apiKey}
              onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
            />
          </div>

          <div className="input-group">
            <label className="input-label">Google Apps Script URL (Sheet Connection)</label>
            <input
              type="text"
              className="text-input"
              placeholder="https://script.google.com/macros/s/..."
              value={config.scriptUrl}
              onChange={(e) => setConfig({ ...config, scriptUrl: e.target.value })}
            />
            <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '4px' }}>
              Paste the Web App URL from your Deployment in Google Sheets here.
            </p>
          </div>

          <button className="btn-primary" onClick={saveConfig} style={{ width: '100%' }}>
            Save Configuration
          </button>
        </div>
      )}

      <div className="glass-card" style={{ padding: '32px' }}>
        <h1 style={{ fontSize: '2rem', marginBottom: '8px', background: 'linear-gradient(to right, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          App Facturas
        </h1>
        <p style={{ color: '#94a3b8', marginBottom: '32px' }}>
          Upload an invoice to extract data automatically.
        </p>

        {/* Upload Section */}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          ref={fileInputRef}
          onChange={handleFileChange}
        />

        <div
          className="file-upload-label"
          onClick={() => fileInputRef.current?.click()}
        >
          {preview ? (
            <img
              src={preview}
              alt="Preview"
              style={{ maxHeight: '300px', maxWidth: '100%', borderRadius: '8px' }}
            />
          ) : (
            <>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: '#38bdf8', marginBottom: '16px' }}>
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <span style={{ color: '#e2e8f0' }}>Tap to take photo or upload</span>
            </>
          )}
        </div>

        {/* Actions */}
        {file && !data && (
          <button
            className="btn-primary"
            style={{ width: '100%' }}
            onClick={processInvoice}
            disabled={loading}
          >
            {loading ? <div className="spinner" /> : 'Extract Data with AI'}
          </button>
        )}

        {/* Form */}
        {data && (
          <div style={{ marginTop: '32px' }}>
            <h3 style={{ marginBottom: '16px', color: '#e2e8f0' }}>Review Data</h3>
            <div className="data-grid">
              <div className="input-group">
                <label className="input-label">Date</label>
                <input name="invoiceDate" className="text-input" value={data.invoiceDate || ''} onChange={handleInputChange} placeholder="DD/MM/YYYY" />
              </div>
              <div className="input-group">
                <label className="input-label">Due Date (Vence)</label>
                <input name="dueDate" className="text-input" value={data.dueDate || ''} onChange={handleInputChange} placeholder="DD/MM/YYYY" />
              </div>
              <div className="input-group">
                <label className="input-label">Invoice Number</label>
                <input name="invoiceNo" className="text-input" value={data.invoiceNo} onChange={handleInputChange} />
              </div>
              <div className="input-group">
                <label className="input-label">Client Name</label>
                <input name="client" className="text-input" value={data.client} onChange={handleInputChange} />
              </div>
              <div className="input-group">
                <label className="input-label">Gallonage</label>
                <input name="gallonage" className="text-input" value={data.gallonage} onChange={handleInputChange} />
              </div>
              <div className="input-group">
                <label className="input-label">Price / Gal</label>
                <input name="price" className="text-input" value={data.price} onChange={handleInputChange} />
              </div>
              <div className="input-group">
                <label className="input-label">Freight (Flete)</label>
                <input name="freight" className="text-input" value={data.freight} onChange={handleInputChange} />
              </div>
            </div>

            <div className="data-grid">
              <div className="input-group">
                <label className="input-label">Value</label>
                <input name="value" className="text-input" value={data.value} onChange={handleInputChange} />
              </div>
              <div className="input-group">
                <label className="input-label">Total</label>
                <input name="total" className="text-input" value={data.total} onChange={handleInputChange} />
              </div>
            </div>

            <button
              className="btn-primary"
              style={{ width: '100%', marginTop: '16px' }}
              onClick={saveToSheets}
              disabled={loading}
            >
              {loading ? <div className="spinner" /> : 'Confirm & Save to Sheets'}
            </button>
          </div>
        )}

        {/* Status */}
        {status && (
          <div style={{
            marginTop: '24px',
            padding: '16px',
            background: status.includes('Success') ? 'rgba(34, 197, 94, 0.2)' : 'rgba(255,255,255,0.05)',
            border: status.includes('Success') ? '1px solid #22c55e' : 'none',
            borderRadius: '8px',
            textAlign: 'center',
            color: status.includes('Success') ? '#4ade80' : 'white'
          }}>
            {status}
          </div>
        )}

      </div>
    </main>
  );
}
