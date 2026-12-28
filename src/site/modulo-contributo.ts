if (new URLSearchParams(location.search).has('rilievo')) {
  void import('./rilievo.ts')
} else {
  void import('./segnala.ts')
}
