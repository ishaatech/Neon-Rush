
export default function Navbar() {
  return (
    <nav className="navbar">
      <a className="logo" href="#">NEON<span>RUSH</span></a>
      <div className="nav-links">
        <a href="#">HOME</a>
        <a href="#garage">GARAGE</a>
        <a href="#play">RACES</a>
        <a href="#about">ABOUT</a>
      </div>
      <span className="system-status">● SYSTEM ONLINE</span>
    </nav>
  );
}
