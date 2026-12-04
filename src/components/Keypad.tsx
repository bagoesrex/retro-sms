import { memo } from 'react';

export interface KeypadProps {
  onKeyPress: (key: string) => void;
}

const KEYPAD_KEYS: ReadonlyArray<readonly [key: string, sub: string]> = [
  ['1', 'o_o'],
  ['2', 'ABC'],
  ['3', 'DEF'],
  ['4', 'GHI'],
  ['5', 'JKL'],
  ['6', 'MNO'],
  ['7', 'PQRS'],
  ['8', 'TUV'],
  ['9', 'WXYZ'],
  ['*', '+'],
  ['0', '⎵'],
  ['#', '⇧'],
];

export const Keypad = memo(function Keypad({ onKeyPress }: KeypadProps) {
  return (
    <div className="keypad" role="group" aria-label="Keypad T9">
      {KEYPAD_KEYS.map(([key, sub]) => (
        <button
          key={key}
          type="button"
          className="key-btn"
          onClick={() => onKeyPress(key)}
        >
          <span className="key-num">{key}</span>
          <span className="key-sub">{sub}</span>
        </button>
      ))}
    </div>
  );
});
