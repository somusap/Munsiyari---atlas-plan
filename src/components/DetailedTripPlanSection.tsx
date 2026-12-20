import React, { useState } from 'react';
import { ChevronDown, ChevronUp, FileSpreadsheet, FileText, Trash2, Upload } from 'lucide-react';
import type { TripPlanDetails } from '../utils/importParsers';

interface DetailedTripPlanSectionProps {
  details: TripPlanDetails;
  onOpenImport: () => void;
  onClearDetails: () => void;
}

export const DetailedTripPlanSection: React.FC<DetailedTripPlanSectionProps> = ({
  details,
  onOpenImport,
  onClearDetails,
}) => {
  const [expandedDay, setExpandedDay] = useState<number | null>(null);
  const dayEntries = Object.entries(details.dayDetails).sort(([a], [b]) => Number(a) - Number(b));
  const hasImportedData =
    details.sourceFiles.length > 0 || dayEntries.length > 0 || details.generalSections.length > 0;

  return (
    <section
      id="notes"
      className="no-print mt-14 scroll-mt-20 border-t border-[#D6CEBE] pt-10"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#78716C]">
            {hasImportedData ? 'Imported Dossier & Field Notes' : 'Field Notes'}
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1C1917]">
            {hasImportedData ? 'Detailed Trip Plan & Rider Notes' : 'Rider Planning Notes'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasImportedData && (
            <button
              type="button"
              onClick={onClearDetails}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-xs font-medium text-[#7C2D12] transition-colors hover:bg-[#FBF0ED] whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Imported Plans
            </button>
          )}
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#C7BEAE] bg-[#FBF9F5] px-3.5 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFEAE0] whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5 text-[#78716C]" />
            Import Excel / DOCX
          </button>
        </div>
      </div>

      {/* Imported Source Files Bar */}
      {details.sourceFiles.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-[#E2DAC9] bg-[#F6F2E9] px-4 py-2.5 text-xs text-[#44403C]">
          {details.sourceFiles.map((file) => (
            <span key={file.id} className="inline-flex items-center gap-1.5">
              {file.type === 'excel' ? (
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" />
              ) : (
                <FileText className="h-3.5 w-3.5 text-[#1E3A8A]" />
              )}
              <strong className="font-medium text-[#1C1917]">{file.name}</strong>
              <span className="text-[#78716C]">· {file.summary}</span>
              <span className="font-mono text-[10.5px] text-[#78716C]">({file.importedAt})</span>
            </span>
          ))}
        </div>
      )}

      {/* Imported Day-by-Day Details */}
      {dayEntries.length > 0 && (
        <div className="mt-6">
          <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#78716C]">
            Day-by-Day Detailed Notes
          </h3>
          <div className="mt-3 divide-y divide-[#E2DAC9] rounded-lg border border-[#D6CEBE] bg-[#FBF9F5]">
            {dayEntries.map(([dayKey, entry]) => {
              const dayNum = Number(dayKey);
              const isExpanded = expandedDay === dayNum || dayEntries.length <= 3;
              return (
                <div key={dayNum}>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedDay(isExpanded && dayEntries.length > 3 ? null : dayNum)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-[#F5F1E6]"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                        <span className="font-mono font-semibold text-[#1C1917]">
                          Day {String(dayNum).padStart(2, '0')}
                        </span>
                        {entry.heading && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#1C1917]">{entry.heading}</span>
                          </>
                        )}
                        {entry.departureTime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[11px]">Start: {entry.departureTime}</span>
                          </>
                        )}
                        {entry.stay && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Stay: {entry.stay}</span>
                          </>
                        )}
                      </div>
                    </div>
                    {dayEntries.length > 3 &&
                      (isExpanded ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-[#78716C]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[#78716C]" />
                      ))}
                  </button>
                  {isExpanded && (
                    <div className="border-t border-[#EFEAE0] bg-[#F9F6F0] px-5 py-3.5">
                      <ul className="space-y-1.5 text-sm leading-relaxed text-[#44403C]">
                        {entry.bullets.map((line, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#9A3412]/70" />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Imported General Sections (Packing, Permits, Contacts, Overview) */}
      {details.generalSections.length > 0 && (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {details.generalSections.map((section, idx) => (
            <div key={`${section.title}-${idx}`} className="border-t border-[#D6CEBE] pt-4">
              <h3 className="font-serif text-lg font-semibold text-[#1C1917]">{section.title}</h3>
              <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[#44403C]">
                {section.lines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Default Baseline Notes */}
      <div className="mt-8 grid gap-8 md:grid-cols-3">
        <div className="border-t border-[#D6CEBE] pt-4">
          <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
            Fuel &amp; Mountain Pacing
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#44403C]">
            Top up in Tanakpur, Lohaghat, and Pithoragarh before pushing past Thal toward Birthi
            Falls and Kalamuni Pass. Expect slower single-lane mountain asphalt after Thal.
          </p>
        </div>
        <div className="border-t border-[#D6CEBE] pt-4">
          <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
            Khaliya Top &amp; Zero Point Trek
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#44403C]">
            Park motorcycles securely at Balati Bend (2,250 m) for the ~6.5 km climb to Khaliya Top
            (3,500 m) and extra ~1 km ridge push to Zero Point (3,700 m). Start early for clear
            Panchachuli views.
          </p>
        </div>
        <div className="border-t border-[#D6CEBE] pt-4">
          <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
            Day 8 Rest &amp; Return Loop
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#44403C]">
            No highway travel on Day 8; explore Munsiyari market after 5 PM and inspect brakes and
            chain tension before descending via Betulidhar, Pithoragarh, Champawat, Sitarganj,
            Kichha, and Rudrapur.
          </p>
        </div>
      </div>
    </section>
  );
};
