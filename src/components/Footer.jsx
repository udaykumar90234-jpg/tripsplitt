import Logo from './Logo.jsx';

export default function Footer() {
  return (
    <footer className="mt-12 border-t border-slate-100 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-slate-500 sm:flex-row">
        <Logo />
        <p>Plan together. Split fairly. Built for the PromptWars x CodersOfIITP hackathon.</p>
      </div>
    </footer>
  );
}
