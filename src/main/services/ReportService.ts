import { BrowserWindow, dialog } from 'electron';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { PdfReportPayload } from '@shared/types';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildReportHtml(payload: PdfReportPayload): string {
  const semaphoreColor =
    payload.semaphore === 'red'
      ? '#E10600'
      : payload.semaphore === 'yellow'
      ? '#FFB000'
      : '#2BD576';

  const semaphoreTitle =
    payload.semaphore === 'red'
      ? 'Atenção imediata recomendada'
      : payload.semaphore === 'yellow'
      ? 'Atenção preventiva recomendada'
      : 'Veículo em condição normal';

  const logoHtml = payload.workshopLogoDataUrl
    ? `<img src="${payload.workshopLogoDataUrl}" alt="Logo" style="max-height:56px;max-width:180px;object-fit:contain;" />`
    : `<div style="font-size:22px;font-weight:700;letter-spacing:1px;">${escapeHtml(payload.workshopName || 'MotorLab Oficina')}</div>`;

  const findingsHtml =
    payload.findings.length === 0
      ? '<p style="color:#4B5563;">Nenhuma falha eletrônica registrada na última leitura.</p>'
      : payload.findings
          .map(
            (f) => `
          <div style="border-left:4px solid ${
            f.level === 'red' ? '#E10600' : f.level === 'yellow' ? '#FFB000' : '#2BD576'
          };padding:8px 12px;margin-bottom:8px;background:#F9FAFB;">
            <div style="font-weight:700;font-size:14px;">${escapeHtml(f.title)}</div>
            <div style="font-size:13px;color:#374151;margin-top:2px;">${escapeHtml(f.clientExplanation)}</div>
          </div>`
          )
          .join('');

  const itemsHtml =
    payload.workOrderItems.length === 0
      ? ''
      : `
      <h2 style="font-size:15px;margin-top:20px;border-bottom:1px solid #E5E7EB;padding-bottom:4px;">Serviços e peças</h2>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:8px;">
        <thead>
          <tr style="background:#F3F4F6;text-align:left;">
            <th style="padding:6px 8px;">Descrição</th>
            <th style="padding:6px 8px;">Qtd</th>
            <th style="padding:6px 8px;text-align:right;">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${payload.workOrderItems
            .map(
              (it) => `
            <tr style="border-bottom:1px solid #E5E7EB;">
              <td style="padding:6px 8px;">${escapeHtml(it.description)}</td>
              <td style="padding:6px 8px;">${it.quantity}</td>
              <td style="padding:6px 8px;text-align:right;">R$ ${((it.quantity * it.unitCents) / 100).toFixed(2).replace('.', ',')}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
      <div style="text-align:right;font-weight:700;font-size:15px;margin-top:8px;">
        Total: R$ ${(payload.totalCents / 100).toFixed(2).replace('.', ',')}
      </div>`;

  return `<!doctype html>
  <html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <style>
      body { font-family: Arial, sans-serif; color: #111827; margin: 28px; line-height: 1.45; }
    </style>
  </head>
  <body>
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #E10600;padding-bottom:12px;">
      <div>${logoHtml}</div>
      <div style="text-align:right;font-size:12px;color:#4B5563;">
        <div><strong>Laudo Técnico Veicular</strong></div>
        <div>Emitido em ${new Date().toLocaleString('pt-BR')}</div>
      </div>
    </div>

    <div style="margin-top:16px;padding:12px;background:#F3F4F6;display:flex;justify-content:space-between;font-size:13px;">
      <div>
        <div><strong>Veículo:</strong> ${escapeHtml(payload.vehicleLabel)}</div>
        <div><strong>Placa:</strong> ${escapeHtml(payload.plate)} · <strong>KM:</strong> ${payload.km.toLocaleString('pt-BR')} km</div>
      </div>
      <div style="text-align:right;">
        <div><strong>Cliente:</strong> ${escapeHtml(payload.customerName || 'Não informado')}</div>
        <div><strong>VIN:</strong> ${escapeHtml(payload.vin || '—')}</div>
      </div>
    </div>

    <div style="margin-top:16px;padding:14px;border:2px solid ${semaphoreColor};background:#FFFFFF;">
      <div style="font-size:12px;text-transform:uppercase;color:#6B7280;">Avaliação Geral (Semáforo)</div>
      <div style="font-size:18px;font-weight:700;color:${semaphoreColor};margin-top:2px;">
        ${escapeHtml(semaphoreTitle)}
      </div>
      <div style="font-size:13px;color:#374151;margin-top:4px;">${escapeHtml(payload.summaryText)}</div>
    </div>

    <h2 style="font-size:15px;margin-top:20px;border-bottom:1px solid #E5E7EB;padding-bottom:4px;">Resultado da inspeção</h2>
    ${findingsHtml}

    ${itemsHtml}

    ${
      payload.signatureDataUrl
        ? `<div style="margin-top:24px;">
             <div style="font-size:12px;color:#6B7280;">Assinatura do cliente (Check-in):</div>
             <img src="${payload.signatureDataUrl}" alt="Assinatura" style="max-height:70px;border-bottom:1px solid #9CA3AF;margin-top:4px;" />
           </div>`
        : ''
    }
  </body>
  </html>`;
}

export async function generatePdfReport(
  payload: PdfReportPayload,
  defaultDir: string
): Promise<{ savedPath: string } | null> {
  const defaultFile = path.join(
    defaultDir,
    `laudo-${payload.plate.replace(/[^A-Z0-9]/gi, '')}-${new Date().toISOString().slice(0, 10)}.pdf`
  );

  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Salvar Laudo em PDF',
    defaultPath: defaultFile,
    filters: [{ name: 'Documento PDF', extensions: ['pdf'] }]
  });

  if (canceled || !filePath) return null;

  const win = new BrowserWindow({
    show: false,
    width: 800,
    height: 1000,
    webPreferences: {
      sandbox: true
    }
  });

  try {
    const html = buildReportHtml(payload);
    await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    const pdfBuffer = await win.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4'
    });
    fs.writeFileSync(filePath, pdfBuffer);
    return { savedPath: filePath };
  } finally {
    win.close();
  }
}
