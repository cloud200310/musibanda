import { useEffect, useRef, useState } from 'react'
import { ChevronDown, LogOut, Menu, UserRound, X } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { getAssetUrl } from '../lib/api'
import { getBrowseMusiciansUrl, moreEvents, popularEvents } from '../lib/events'
import { getUserDisplayName } from '../lib/users'
import BrandLogo from './BrandLogo'

function EventLinks({ onSelect }: { onSelect: () => void }) {
  return (
    <>
      <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-blue-300">Popular events</p>
      {popularEvents.map((event) => (
        <Link key={event} to={getBrowseMusiciansUrl({ event })} onClick={onSelect} className="block rounded-lg px-3 py-2 text-sm text-slate-200 transition hover:bg-white/5 hover:text-blue-300">
          {event}
        </Link>
      ))}
      <p className="px-3 pb-2 pt-4 text-[10px] font-bold uppercase tracking-[0.16em] text-blue-300">More events</p>
      {moreEvents.map((event) => (
        <Link key={event} to={getBrowseMusiciansUrl({ event })} onClick={onSelect} className="block rounded-lg px-3 py-2 text-sm text-slate-200 transition hover:bg-white/5 hover:text-blue-300">
          {event}
        </Link>
      ))}
    </>
  )
}

function SiteNavigation() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [eventsOpen, setEventsOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [navVisible, setNavVisible] = useState(true)
  const [logoutError, setLogoutError] = useState('')
  const lastScrollY = useRef(0)
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()
  const avatarUrl = getAssetUrl(user?.profileImageUrl)

  useEffect(() => {
    lastScrollY.current = window.scrollY

    const handleScroll = () => {
      const currentScrollY = window.scrollY
      const scrollDifference = currentScrollY - lastScrollY.current

      if (currentScrollY <= 0 || menuOpen || eventsOpen || accountOpen || scrollDifference < -4) {
        setNavVisible(true)
      } else if (scrollDifference > 4) {
        setNavVisible(false)
      }

      if (Math.abs(scrollDifference) > 4) {
        lastScrollY.current = currentScrollY
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [menuOpen, eventsOpen, accountOpen])

  const closeMenu = () => {
    setMenuOpen(false)
    setEventsOpen(false)
    setAccountOpen(false)
  }

  const accountLinks = user?.role === 'admin'
    ? [
        { label: 'My Profile', href: '/account/profile' },
        { label: 'Account Settings', href: '/account/settings' },
        { label: 'Admin Dashboard', href: '/admin/dashboard' },
      ]
    : user?.role === 'musician'
      ? [
          { label: 'My Profile', href: '/musician/profile' },
          { label: 'My Bookings', href: '/musician/bookings' },
          { label: 'Account Settings', href: '/account/settings' },
        ]
      : [
          { label: 'My Profile', href: '/account/profile' },
          { label: 'My Bookings', href: '/customer/bookings' },
          { label: 'Account Settings', href: '/account/settings' },
        ]

  async function handleLogout() {
    setLogoutError('')
    try {
      await logout()
      closeMenu()
      navigate('/', { replace: true })
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Could not log out. Please try again.')
    }
  }

  return (
    <header
      onFocusCapture={() => setNavVisible(true)}
      className={`sticky top-0 z-50 border-b border-white/10 bg-[#111827] text-white transition-transform duration-300 ease-in-out motion-reduce:transition-none ${navVisible ? 'translate-y-0' : '-translate-y-full'}`}
    >
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10"
      >
        <BrandLogo
          onClick={closeMenu}
          className="transition hover:opacity-90"
          imageClassName="h-20 w-auto"
        />

        <div className="hidden items-center gap-6 lg:flex">
          <Link to="/" className="text-sm font-medium text-white/75 transition hover:text-blue-300">Home</Link>
          <div className="relative" onMouseEnter={() => setEventsOpen(true)} onMouseLeave={() => setEventsOpen(false)}>
            <button type="button" aria-expanded={eventsOpen} aria-haspopup="true" onClick={() => setEventsOpen(true)} className="inline-flex items-center gap-1 text-sm font-medium text-white/75 transition hover:text-blue-300">
              Events <ChevronDown size={15} className={`transition ${eventsOpen ? 'rotate-180' : ''}`} />
            </button>
            {eventsOpen && (
              <div className="absolute left-1/2 top-full z-50 w-72 -translate-x-1/2 rounded-2xl border border-[#303642] bg-[#1B1F29] p-2 pt-5 shadow-2xl shadow-black/40">
                <Link to={getBrowseMusiciansUrl()} onClick={closeMenu} className="mb-1 block rounded-lg bg-blue-600/15 px-3 py-2.5 text-sm font-bold text-blue-300 transition hover:bg-blue-600/25">All Events</Link>
                <div className="max-h-[min(65vh,460px)] overflow-y-auto pr-1"><EventLinks onSelect={closeMenu} /></div>
              </div>
            )}
          </div>
          <Link to={getBrowseMusiciansUrl()} onClick={closeMenu} className="text-sm font-medium text-white/75 transition hover:text-blue-300">Browse Musicians</Link>
          <Link to="/#how-it-works" className="text-sm font-medium text-white/75 transition hover:text-blue-300">How It Works</Link>
          <Link to="/#about" className="text-sm font-medium text-white/75 transition hover:text-blue-300">About Us</Link>
        </div>

        {!loading && (user ? (
          <div className="relative hidden lg:block">
            <button type="button" aria-expanded={accountOpen} aria-haspopup="true" onClick={() => setAccountOpen((open) => !open)} className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/5">
              <span className="grid h-7 w-7 place-items-center overflow-hidden rounded-full bg-blue-600 text-xs font-bold text-white">{avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : <UserRound size={15} />}</span>
              <span className="max-w-36 truncate">{getUserDisplayName(user)}</span>
              <ChevronDown size={15} className={`transition ${accountOpen ? 'rotate-180' : ''}`} />
            </button>
            {accountOpen && (
              <div className="absolute right-0 top-full z-50 mt-3 w-60 rounded-2xl border border-[#303642] bg-[#1B1F29] p-2 shadow-2xl shadow-black/40">
                <div className="border-b border-[#303642] px-3 py-2">
                  <p className="truncate text-sm font-semibold text-white">{getUserDisplayName(user)}</p>
                  <p className="mt-0.5 text-xs capitalize text-slate-400">{user.role}</p>
                </div>
                {accountLinks.map((item) => (
                  <Link key={item.href} to={item.href} onClick={closeMenu} className="mt-1 block rounded-lg px-3 py-2 text-sm text-slate-200 transition hover:bg-white/5 hover:text-blue-300">{item.label}</Link>
                ))}
                <button type="button" onClick={() => void handleLogout()} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-white/5 hover:text-blue-300"><LogOut size={15} /> Logout</button>
                {logoutError && <p role="alert" className="px-3 py-2 text-xs text-rose-300">{logoutError}</p>}
              </div>
            )}
          </div>
        ) : (
          <div className="hidden items-center gap-3 md:flex">
            <Link to="/login" className="rounded-full px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10">Log in</Link>
            <Link to="/register" className="rounded-full bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300">Join Musibanda</Link>
          </div>
        ))}

        <button
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen((open) => !open)}
          className="grid h-11 w-11 place-items-center rounded-xl border border-white/15 text-white transition hover:bg-white/10 lg:hidden"
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </nav>

      {menuOpen && (
        <div id="mobile-navigation" className="border-t border-white/10 bg-[#111827] px-5 pb-5 lg:hidden">
          <div className="mx-auto flex max-h-[calc(100dvh-5rem)] max-w-7xl flex-col gap-1 overflow-y-auto">
            <Link to="/" onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm font-medium text-white/80 transition hover:bg-white/5 hover:text-blue-300">Home</Link>
            <button type="button" aria-expanded={eventsOpen} onClick={() => setEventsOpen((open) => !open)} className="flex items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-medium text-white/80 transition hover:bg-white/5 hover:text-blue-300">Events <ChevronDown size={16} className={`transition ${eventsOpen ? 'rotate-180' : ''}`} /></button>
            {eventsOpen && <div className="max-h-72 overflow-y-auto rounded-xl border border-white/10 bg-black/10 p-2">
              <Link to={getBrowseMusiciansUrl()} onClick={closeMenu} className="mb-1 block rounded-lg px-3 py-2 text-sm font-bold text-blue-300 hover:bg-white/5">All Events</Link>
              <EventLinks onSelect={closeMenu} />
            </div>}
            <Link to={getBrowseMusiciansUrl()} onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm font-medium text-white/80 transition hover:bg-white/5 hover:text-blue-300">Browse Musicians</Link>
            <Link to="/#how-it-works" onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm font-medium text-white/80 transition hover:bg-white/5 hover:text-blue-300">How It Works</Link>
            <Link to="/#about" onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm font-medium text-white/80 transition hover:bg-white/5 hover:text-blue-300">About Us</Link>
            {!loading && (user ? (
              <div className="mt-2 border-t border-white/10 pt-3">
                <p className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-white">
                  <span className="grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-600 text-white">
                    {avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : <UserRound size={15} />}
                  </span>
                  <span className="truncate">{getUserDisplayName(user)}</span>
                </p>
                <p className="px-3 pb-2 text-xs capitalize text-slate-400">{user.role}</p>
                {accountLinks.map((item) => <Link key={item.href} to={item.href} onClick={closeMenu} className="block rounded-xl px-3 py-3 text-sm text-white/80 hover:bg-white/5 hover:text-blue-300">{item.label}</Link>)}
                <button type="button" onClick={() => void handleLogout()} className="flex w-full items-center gap-2 rounded-xl px-3 py-3 text-left text-sm text-white/80 hover:bg-white/5 hover:text-blue-300"><LogOut size={16} /> Logout</button>
                {logoutError && <p role="alert" className="px-3 py-2 text-xs text-rose-300">{logoutError}</p>}
              </div>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
                <Link to="/login" onClick={closeMenu} className="rounded-full border border-white/20 px-4 py-3 text-center text-sm font-semibold text-white">Log in</Link>
                <Link to="/register" onClick={closeMenu} className="rounded-full bg-amber-400 px-4 py-3 text-center text-sm font-bold text-slate-950">Join Musibanda</Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </header>
  )
}

export default SiteNavigation
