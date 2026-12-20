"use client";

export function DeleteCharacterButton({ name }: { name: string }) {
  return (
    <button
      className="text-sm text-danger hover:underline"
      onClick={(e) => {
        if (!confirm(`Delete ${name}? This can't be undone.`)) e.preventDefault();
      }}
    >
      Delete character
    </button>
  );
}
