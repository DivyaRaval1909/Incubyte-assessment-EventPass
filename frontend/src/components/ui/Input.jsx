export function Input({ label, error, className = '', ...props }) {
  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-medium text-zinc-700">{label}</label>}
      <input
        className={`h-9 w-full rounded-lg border bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 transition-colors duration-150 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 disabled:bg-zinc-50 disabled:text-zinc-500 ${
          error ? 'border-rose-500' : 'border-zinc-200 hover:border-zinc-300'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}

export function Select({ label, className = '', children, ...props }) {
  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-medium text-zinc-700">{label}</label>}
      <select
        className={`h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 transition-colors duration-150 hover:border-zinc-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
