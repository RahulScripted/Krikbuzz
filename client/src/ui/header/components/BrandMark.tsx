interface Props {
  onClick: () => void;
}

export function BrandMark({ onClick }: Props) {
  return (
    <button
      type="button"
      className="flex shrink-0 items-center p-1 text-[1.28rem] font-extrabold tracking-[-0.03em]"
      onClick={onClick}
      aria-label="Krikbuzz home"
    >
      <span className="inline-flex items-center">
        <span className="mr-[3px] rounded-full bg-white px-1.5 py-px italic text-brand">krik</span>
        <span className="italic">buzz</span>
      </span>
    </button>
  );
}
