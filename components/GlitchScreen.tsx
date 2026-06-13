'use client';
interface Props { active: boolean; }

export default function GlitchScreen({ active }: Props) {
  if (!active) return null;
  return (
    <div id="glitch-screen" className="active">
      <div className="glitch-bar" />
      <div id="glitch-bigtext">PROTOCOL BREACH</div>
      <div id="glitch-terminal">
        <div className="err">CRITICAL: Day streak violated</div>
        <div className="warn">RESET PROTOCOL ENGAGED</div>
        <div>Rebooting from Day 1...</div>
      </div>
    </div>
  );
}
