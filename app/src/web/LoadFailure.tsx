export function LoadFailure({ label, retry }: { label: string; retry: () => void }) {
  return <div className="empty" role="alert">
    <p>{label}打不开。</p>
    <button className="btn" type="button" onClick={retry}>重试</button>
  </div>;
}
