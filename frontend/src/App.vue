<template>
  <main class="min-h-screen bg-slate-950 px-6 py-10 text-slate-100 sm:px-10">
    <div class="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl flex-col">
      <header class="flex items-center gap-3">
        <div
          class="grid size-11 place-items-center rounded-xl bg-violet-500/15 text-xl text-violet-300"
          aria-hidden="true"
        >
          🎒
        </div>
        <div>
          <p class="text-lg font-semibold tracking-tight">BotBag</p>
          <p class="text-sm text-slate-400">Tu colección personal de bots</p>
        </div>
      </header>

      <section class="grid flex-1 content-center gap-8 py-16 lg:grid-cols-[1fr_auto] lg:items-center">
        <div class="max-w-2xl">
          <p class="mb-4 text-sm font-medium uppercase tracking-[0.2em] text-violet-300">
            Tu inventario, listo para organizar
          </p>
          <h1 class="text-4xl font-bold tracking-tight text-white sm:text-6xl">
            Todos tus bots.
            <span class="text-violet-300">En un solo lugar.</span>
          </h1>
          <p class="mt-6 max-w-xl text-lg leading-8 text-slate-300">
            Guarda tus bots favoritos, añade notas de configuración y prepara invitaciones para tus
            servidores.
          </p>
        </div>

        <div class="w-full max-w-sm rounded-2xl border border-white/10 bg-white/5 p-6 shadow-2xl">
          <div class="mb-6 flex items-center justify-between">
            <h2 class="font-semibold text-white">Tu bolso</h2>
            <span class="rounded-full bg-violet-400/10 px-3 py-1 text-xs text-violet-200">
              MVP
            </span>
          </div>
          <div class="rounded-xl border border-dashed border-slate-700 px-5 py-8 text-center">
            <p class="text-sm font-medium text-slate-200">Tu colección empieza aquí</p>
            <p class="mt-2 text-sm text-slate-400">
              Conecta tu cuenta para guardar y organizar bots.
            </p>
          </div>
        </div>
      </section>

      <footer class="border-t border-white/10 pt-5 text-sm text-slate-500">
        BotBag · Inventario personal de bots de Discord
      </footer>
    </div>
  </main>
</template>
