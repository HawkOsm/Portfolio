const SIZE = 7;

// A number from 0 to 1 that is always the same for the same words.
const chance = (words) => {
    let h = 2166136261;
    for (const c of words) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const tilesOf = (id) => {
    const tiles = [];
    for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++) {
            const seed = `${id}:${Math.min(x, SIZE - 1 - x)}:${y}`; // the left half mirrors the right
            if (chance(seed) < 0.42) continue;
            const paint = chance(`paint${seed}`);
            tiles.push({ x, y, paint: paint < 0.5 ? 'a' : paint < 0.82 ? 'b' : 'c' });
        }
    return tiles;
};

// A sign of its own for every project, drawn from its id like the default avatars on GitHub.
// Its tiles fly apart while the project is pointed at.
const Emblem = ({ id }) => (
    <svg className="emblem" viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        {tilesOf(id).map(({ x, y, paint }) => (
            <rect
                key={`${x}${y}`}
                x={x}
                y={y}
                width="1.01"
                height="1.01"
                className={`paint-${paint}`}
                style={{
                    '--x': `${((x - 3) * (0.25 + chance(`x${x}${y}`) * 0.5)).toFixed(2)}px`,
                    '--y': `${((y - 3) * (0.25 + chance(`y${x}${y}`) * 0.5)).toFixed(2)}px`,
                    '--turn': `${Math.round((chance(`t${x}${y}`) - 0.5) * 160)}deg`,
                }}
            />
        ))}
    </svg>
);

export default Emblem;
