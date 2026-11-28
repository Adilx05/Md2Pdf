import type { ChangeEvent, FC } from 'react';
import {
  DEFAULT_DOCUMENT_SETTINGS,
  type DocumentSettings,
  type PageOrientation,
  type PageSize,
} from '../engine/types';

type PageSettingsProps = {
  settings: DocumentSettings;
  onChange: (settings: DocumentSettings) => void;
};

const SettingsIcon: FC = () => (
  <svg className="page-settings__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="8" cy="17" r="2" />
  </svg>
);

const PageSettings: FC<PageSettingsProps> = ({ settings, onChange }) => {
  const update = <K extends keyof DocumentSettings,>(key: K, value: DocumentSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const handlePageSize = (event: ChangeEvent<HTMLSelectElement>) => update('pageSize', event.target.value as PageSize);
  const handleOrientation = (event: ChangeEvent<HTMLSelectElement>) => update('orientation', event.target.value as PageOrientation);
  const handleFontSize = (event: ChangeEvent<HTMLSelectElement>) => update('fontSize', Number(event.target.value));

  return (
    <details className="page-settings">
      <summary className="page-settings__summary" aria-label="PDF page settings">
        <SettingsIcon />
        <span>{settings.pageSize} · {settings.orientation === 'portrait' ? 'Portrait' : 'Landscape'}</span>
      </summary>

      <div className="page-settings__popover">
        <div className="page-settings__heading">
          <strong>PDF page setup</strong>
          <button type="button" onClick={() => onChange({ ...DEFAULT_DOCUMENT_SETTINGS })}>Reset</button>
        </div>
        <p className="page-settings__note">Applied when you download the PDF.</p>

        <div className="page-settings__grid">
          <label>
            <span>Paper</span>
            <select value={settings.pageSize} onChange={handlePageSize}>
              <option value="A4">A4</option>
              <option value="LETTER">Letter</option>
            </select>
          </label>
          <label>
            <span>Orientation</span>
            <select value={settings.orientation} onChange={handleOrientation}>
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </label>
        </div>

        <label className="page-settings__range">
          <span>Margins <output>{settings.margin} mm</output></span>
          <input
            type="range"
            min="8"
            max="28"
            step="1"
            value={settings.margin}
            onChange={(event) => update('margin', Number(event.target.value))}
          />
        </label>

        <label>
          <span>Text size</span>
          <select value={settings.fontSize} onChange={handleFontSize}>
            <option value="10">10 pt</option>
            <option value="11">11 pt</option>
            <option value="12">12 pt</option>
          </select>
        </label>

        <label className="page-settings__check">
          <input
            type="checkbox"
            checked={settings.pageNumbers}
            onChange={(event) => update('pageNumbers', event.target.checked)}
          />
          <span>Show page numbers</span>
        </label>
      </div>
    </details>
  );
};

export default PageSettings;
