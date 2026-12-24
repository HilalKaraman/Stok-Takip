// Servis işine eklenen fotoğraflar (ör. arıza ve teslim hali).
import { Camera, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAction } from '../lib/hooks';

export default function JobPhotos({ document, canEdit, onChanged }) {
  const [isBusy, run] = useAction();
  const change = async (request, message) => {
    if (await run(request, message)) onChanged();
  };
  const upload = (event) => {
    const form = new FormData();
    form.append('image', event.target.files[0]);
    event.target.value = '';
    change(() => api.post(`/documents/${document.id}/photos`, form), 'Fotoğraf eklendi');
  };
  const remove = (photoId) => {
    if (!window.confirm('Fotoğraf silinsin mi?')) return;
    change(() => api.delete(`/documents/${document.id}/photos/${photoId}`), 'Fotoğraf silindi');
  };

  return (
    <section className="card photos">
      <div className="card-title">
        <h2>İş fotoğrafları</h2>
        {canEdit && (
          <label className="btn"><Camera /> {isBusy ? 'Yükleniyor…' : 'Fotoğraf ekle'}
            <input type="file" accept="image/*" hidden disabled={isBusy} onChange={upload} />
          </label>
        )}
      </div>
      {!document.photos.length && <p className="muted">Henüz fotoğraf yok.</p>}
      <ul className="gallery">
        {document.photos.map((photo) => (
          <li key={photo.id}>
            <a href={photo.url} target="_blank" rel="noreferrer"><img src={photo.url} alt="İş fotoğrafı" loading="lazy" /></a>
            {canEdit && (
              <button type="button" className="btn icon danger" onClick={() => remove(photo.id)} aria-label="Fotoğrafı sil">
                <Trash2 />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
