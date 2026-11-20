import { Link } from "react-router-dom";
import { useTitle } from "../hooks";

export function Missing() {
  useTitle("Frequenza assente");
  return (
    <div className="missing">
      <p className="kicker">404</p>
      <h1>Questa frequenza non esiste.</h1>
      <Link className="btn" to="/">
        Torna all'indice
      </Link>
    </div>
  );
}
