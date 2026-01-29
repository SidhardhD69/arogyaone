export default function ProductPage({ params }: any) {
  return (
    <main>
      <h1>{params.slug}</h1>
      <p>Product details coming soon.</p>
      <button disabled>Add to cart</button>
    </main>
  );
}
