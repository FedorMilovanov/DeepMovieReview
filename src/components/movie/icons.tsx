export const pad = (n: number) => String(n).padStart(2, "0");
const symbol = {
  book: "M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14",
  shot: "M3 5h18v14H3zM7 5v14M17 5v14M3 10h4m-4 4h4m10-4h4m-4 4h4",
  list: "M3 6h2m4 0h12M3 12h2m4 0h12M3 18h2m4 0h12",
  close: "m6 6 12 12M18 6 6 18",
  right: "M2 12h19M14 5l7 7-7 7",
  left: "M22 12H3m7-7-7 7 7 7",
  expand: "M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
  play: "M7 4v16l12-8z",
  pause: "M8 5v14m8-14v14",
  home: "M3 11 12 3l9 8M6 9v12h12V9",
};
export function I({ name }: { name: keyof typeof symbol }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.55"
      width="21"
      height="21"
      aria-hidden="true"
    >
      <path d={symbol[name]} />
    </svg>
  );
}
