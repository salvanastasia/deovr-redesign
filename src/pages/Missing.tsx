import { Link } from "react-router-dom";
import { useTitle } from "../hooks";

export function Missing() {
  useTitle("Page not found");
  return (
    <div className="missing">
      <p className="kicker">404</p>
      <h1>This page doesn’t exist.</h1>
      <Link className="btn" to="/">
        Back to videos
      </Link>
    </div>
  );
}
