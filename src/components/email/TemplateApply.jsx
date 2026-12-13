import React, { useState, useMemo, useCallback, memo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { FileText, Loader2 } from "lucide-react";

import { inspectTemplate } from '@/components/email/templateFields';

function TemplateApply({ onApply }) {
  const { data: templates = [], isLoading, isError } = useQuery({
    queryKey: ['email-templates'],
    queryFn: () => base44.entities.EmailTemplate.list('-updated_date', 200),
    staleTime: 5 * 60_000,
  });
  const [selected, setSelected] = useState(null);
  const [vars, setVars] = useState({});
  const active = useMemo(() => templates.filter(template => template.is_active !== false), [templates]);
  const current = active.find(template => template.id === selected);
  const draft = inspectTemplate(current?.subject, current?.body, vars);
  const ready = !draft.malformed && draft.subject.trim() && draft.body.trim() && [...draft.required].every(key => Object.hasOwn(vars, key) && vars[key].trim());
  const varKeys = draft.fields;

  const updateVar = useCallback((key, value) => {
    setVars(prev => ({ ...prev, [key]: value }));
  }, []);

  return (
    <Card className="p-3 sm:p-4 mb-3 sm:mb-4">
      <div className="flex items-center gap-2 mb-2 sm:mb-3">
        <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-teal-700" />
        <h3 className="font-semibold text-sm sm:text-base">Use a template</h3>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 sm:gap-3 items-end">
        <div className="md:col-span-1">
          <label className="text-[10px] sm:text-xs text-gray-500">Template</label>
          <Select value={current?.id || ''} onValueChange={id => { setSelected(id); setVars({}); }} disabled={isError || !active.length}>
            <SelectTrigger className="h-8 sm:h-9 text-sm">
              {isLoading ? (
                <span className="flex items-center gap-2 text-gray-400">
                  <Loader2 className="w-3 h-3 animate-spin" /> Loading...
                </span>
              ) : (
                <SelectValue placeholder={isError ? 'Could not load templates' : active.length ? 'Select a template' : 'No active templates'} />
              )}
            </SelectTrigger>
            <SelectContent>
              {active.map(t => (
                <SelectItem key={t.id} value={t.id} className="text-sm">{t.name}{active.some(other => other.id !== t.id && other.name === t.name) ? ` · ${new Date(t.updated_date || t.created_date).toLocaleDateString()}` : ''}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {current && varKeys.length > 0 && (
          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
            {varKeys.map(k => (
              <div key={k} className="space-y-0.5">
                <label htmlFor={`template-field-${k}`} className="text-[10px] sm:text-xs text-gray-500 block">{k.replaceAll('_', ' ')}{draft.required.has(k) ? ' *' : ' (optional)'}</label>
                <Input id={`template-field-${k}`}
                  value={Object.hasOwn(vars, k) ? vars[k] : ''}
                  onChange={(e) => updateVar(k, e.target.value)} 
                  className="h-8 sm:h-9 text-sm"
                  maxLength={200}
                />
              </div>
            ))}

          </div>
        )}
      </div>
      {current && (
        <div className="mt-3 sm:mt-4">
          {draft.malformed && <p role="alert" className="mb-2 text-sm text-destructive">This template has an unfinished placeholder. Edit it before applying.</p>}
          <Button disabled={!ready} onClick={() => onApply(draft.subject, draft.body)} className="bg-teal-700 hover:bg-teal-800 text-white h-8 sm:h-9 text-xs sm:text-sm">
            Apply to compose
          </Button>
        </div>
      )}
    </Card>
  );
}

export default memo(TemplateApply);