// Müşteriye verilen yazdırılabilir belge (ekranda fiş, yazıcıda/PDF'te tek içerik).
import { formatDate, formatMoney } from '../lib/format';
import { KIND_LABELS, PAYMENT_LABELS } from '../lib/labels';
import logo from '../assets/logo.png';

// Fiyatlar KDV dahildir; matrah ve KDV oran bazında ayrıştırılır.
function VatSummary({ lines }) {
  const byRate = new Map();
  for (const line of lines) {
    byRate.set(line.vatRate, (byRate.get(line.vatRate) ?? 0) + line.quantity * line.unitPrice);
  }
  return (
    <table className="vat">
      <thead><tr><th>KDV oranı</th><th>Matrah</th><th>KDV</th></tr></thead>
      <tbody>
        {[...byRate].map(([rate, gross]) => (
          <tr key={rate}>
            <td>%{rate}</td>
            <td>{formatMoney((gross * 100) / (100 + rate))}</td>
            <td>{formatMoney((gross * rate) / (100 + rate))}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const paperTitle = ({ kind, status }) => {
  if (status === 'teklif') return 'Teklif';
  return `${KIND_LABELS[kind]} ${status === 'tamamlandi' ? 'fişi' : 'belgesi'}`;
};


export default function Paper({ document }) {
  return (
    <article className="card paper">
      <header>
        <img className="paper-logo" src={logo} alt="Firma logosu" />
        <div className="grow">
          {document.companyName && <h1>{document.companyName}</h1>}
          <small>{[document.branchAddress, document.branchPhone].filter(Boolean).join(' · ')}</small>
          <h2>{paperTitle(document)} #{document.id}{document.status === 'iptal' && ' · İPTAL'}</h2>
          <small>{document.branchName} · {formatDate(document.completedAt ?? document.createdAt)} · {document.username}</small>
          {document.technician && <small>Usta: {document.technician}</small>}
        </div>
        <div className="end">
          <strong>{document.customerName ?? 'Perakende müşteri'}</strong>
          <small>{[document.customerPhone, document.vehicleName].filter(Boolean).join(' · ')}</small>
        </div>
      </header>
      {document.note && <p>{document.note}</p>}
      <table>
        <thead><tr><th>Açıklama</th><th>Adet</th><th>Birim</th><th>Tutar</th></tr></thead>
        <tbody>
          {document.lines.map((line) => (
            <tr key={line.id}>
              <td>{line.description}{line.returnedQuantity > 0 && <small className="danger">{line.returnedQuantity} adet iade</small>}</td>
              <td>{line.quantity}</td>
              <td>{formatMoney(line.unitPrice)}</td>
              <td>{formatMoney(line.quantity * line.unitPrice)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {document.lines.some((line) => line.vatRate > 0) && <VatSummary lines={document.lines} />}
      <div className="total">
        <span>{PAYMENT_LABELS[document.paymentMethod] ?? 'Toplam'}</span>
        <strong>{formatMoney(document.total)}</strong>
      </div>
      <small>Bu belge bilgi amaçlıdır.</small>
    </article>
  );
}
