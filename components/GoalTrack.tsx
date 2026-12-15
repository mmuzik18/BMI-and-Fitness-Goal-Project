// Goal progress bar drawn as a pool lane: the part you've covered is solid
// water, the rest is lane rope, and the target is the wall on the right.
type Props = {
  percent: number;
  startLabel?: string;
  targetLabel: string;
};

export default function GoalTrack({ percent, startLabel, targetLabel }: Props) {
  return (
    <div className="goal-track">
      <div
        className="goal-lane"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progress toward goal"
      >
        <div className="goal-fill" style={{ width: percent + "%" }} />
      </div>
      <div className="goal-ends">
        <span>{startLabel ?? ""}</span>
        <span>{targetLabel}</span>
      </div>
    </div>
  );
}
