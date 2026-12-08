const COLORS = ['from-indigo-500 to-violet-500', 'from-teal-500 to-emerald-500', 'from-orange-500 to-rose-500', 'from-sky-500 to-indigo-500', 'from-fuchsia-500 to-pink-500', 'from-amber-500 to-orange-500'];
export default function Avatar({ name = '?', size = 'md' }) {
  const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const dim = size === 'sm' ? 'h-7 w-7 text-xs' : size === 'lg' ? 'h-12 w-12 text-lg' : 'h-9 w-9 text-sm';
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold text-white ${COLORS[hash % COLORS.length]} ${dim}`} title={name}>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
