export default function EmptyState({ icon: Icon, title, text, children }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white/60 p-8 text-center">
      {Icon && <Icon className="mx-auto mb-3 h-10 w-10 text-indigo-300" />}
      <h3 className="font-bold text-slate-800">{title}</h3>
      {text && <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {children && <div className="mt-4 flex justify-center">{children}</div>}
    </div>
  );
}
