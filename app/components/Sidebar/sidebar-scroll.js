{
  let content = document.querySelector(
    '.sidebar:not(.menu-mobile-only) > .content',
  )

  /* Sites on one origin, such as plugin sites under mootant.org, keep their
     positions apart by the base of the site. Browsers that block site data
     throw on any access to the storage. */
  if (content instanceof HTMLElement) {
    let storageKey = `sidebar-scroll:${content.dataset.scrollKey ?? ''}`
    try {
      content.scrollTop = Number(sessionStorage.getItem(storageKey))
      addEventListener('pagehide', () => {
        try {
          sessionStorage.setItem(storageKey, String(content.scrollTop))
        } catch {}
      })
    } catch {}
  }
}
