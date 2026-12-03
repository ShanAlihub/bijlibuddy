import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>404 — Page nahi mila</h1>
        <p>Yeh page maujood nahi hai. Shayad link purana hai — neeche se sahi page kholein.</p>
      </div>
      <div className="bb-action-bar">
        <Link to="/" className="bb-btn bb-btn-primary">
          Home →
        </Link>
        <Link to="/tools" className="bb-btn bb-btn-outline">
          Saare Tools
        </Link>
        <Link to="/agent" className="bb-btn bb-btn-outline">
          Agent se poochhein
        </Link>
      </div>
    </div>
  );
}
