// The QuickBite logo (public/logo.webp). It's wider than it is tall, so
// `size` sets the height and the width follows the logo's own shape.
export default function Logomark({ size = 38 }) {
  return (
    <img
      src="/logo.webp"
      alt="QuickBite"
      height={size}
      style={{ height: size, width: "auto", objectFit: "contain", flexShrink: 0 }}
    />
  );
}
