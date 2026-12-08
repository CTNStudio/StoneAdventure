export function keyOf(dimension, location) {
    return `${dimension.id}:${location.x}:${location.y}:${location.z}`;
}
