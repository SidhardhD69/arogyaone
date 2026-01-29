import Link from 'next/link';

const links = [
  { href: '/', label: 'Home' },
  { href: '/search', label: 'Search' },
  { href: '/cart', label: 'Cart' }
];

export function Navbar(): JSX.Element {
  return (
    <header className="nav">
      <Link className="brand" href="/">
        ArogyaOne
      </Link>
      <nav>
        {links.map((link) => (
          <Link key={link.href} href={link.href} className="nav-link">
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
