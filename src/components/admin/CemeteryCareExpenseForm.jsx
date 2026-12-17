import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function CemeteryCareExpenseForm({ today, onSaved }) {
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState('');
  const save = useMutation({
    mutationFn: expense => base44.entities.CemeteryCareExpense.create(expense),
    onSuccess: async (_, expense) => {
      onSaved(expense.paid_date);
      await queryClient.invalidateQueries({ queryKey: ['cemetery-care-report'] });
    },
  });
  function submit(event) {
    event.preventDefault();
    if (save.isPending) return;
    save.reset();
    setFormError('');
    const form = event.currentTarget;
    const values = new FormData(form);
    const description = String(values.get('description')).trim();
    const paid_date = String(values.get('paid_date'));
    const amount_cents = Math.round(Number(values.get('amount')) * 100);
    if (!description || !Number.isSafeInteger(amount_cents) || amount_cents < 1 || amount_cents > 9999999999 || paid_date < '1900-01-01' || paid_date > today) {
      setFormError('Enter a description, a valid paid date, and an amount greater than zero.');
      return;
    }
    save.mutate({ paid_date, description, amount_cents }, { onSuccess: () => form.reset() });
  }
  return <details className="rounded-md border p-3">
    <summary className="cursor-pointer text-sm font-semibold">Record a care expense</summary>
    <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={submit}>
      <label className="text-sm font-medium">Paid date<Input name="paid_date" type="date" min="1900-01-01" max={today} defaultValue={today} required /></label>
      <label className="min-w-44 flex-1 text-sm font-medium">Description<Input name="description" maxLength={160} placeholder="e.g. Grounds mowing" required /></label>
      <label className="text-sm font-medium">Amount (USD)<Input name="amount" type="number" min="0.01" max="99999999.99" step="0.01" className="w-32" required /></label>
      <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save expense'}</Button>
      {save.isSuccess && <p className="w-full text-sm" role="status">Expense recorded.</p>}
      {(formError || save.isError) && <p className="w-full text-sm text-destructive" role="alert">{formError || 'Couldn’t save the expense. Please try again.'}</p>}
    </form>
  </details>;
}