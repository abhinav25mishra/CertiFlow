import { Award, ShieldCheck, CheckCircle2 } from 'lucide-react'

function App() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-950 px-6 py-12">
      <div className="w-full max-w-lg text-center">
        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-3xl bg-indigo-600 shadow-2xl shadow-indigo-500/30">
          <Award className="h-11 w-11 text-white" />
        </div>

        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-2 text-xs font-medium text-indigo-300">
          <ShieldCheck size={15} />
          Secure Certificate Management
        </div>

        <h1 className="text-5xl font-bold tracking-tight text-white">
          Certi<span className="text-indigo-400">Flow</span>
        </h1>

        <p className="mt-5 leading-relaxed text-slate-400">
          Automated Certificate Generation and Distribution System
        </p>

        <div className="mt-10 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-left">
          <h2 className="mb-5 font-semibold text-white">
            System Initialization
          </h2>

          {[
            'React and TypeScript configured',
            'Tailwind CSS configured',
            'Certificate libraries installed',
            'Project foundation initialized',
          ].map((item) => (
            <div key={item} className="mb-4 flex items-center gap-3">
              <CheckCircle2 size={19} className="text-emerald-400" />
              <span className="text-sm text-slate-300">{item}</span>
            </div>
          ))}
        </div>

        <p className="mt-8 text-xs text-slate-500">
          CertiFlow · Development Build v0.1.0
        </p>
      </div>
    </main>
  )
}

export default App
