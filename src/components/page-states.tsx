import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

export function PageError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-3xl font-semibold">Sahifa yuklanmadi</h1>
      <p className="text-sm text-muted-foreground">Internet aloqasini tekshirib, qaytadan urinib ko'ring.</p>
      <button
        type="button"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
        className="rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground"
      >
        Qaytadan urinish
      </button>
    </div>
  );
}

export function PageNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-3xl font-semibold">Topilmadi</h1>
      <p className="text-sm text-muted-foreground">Bu sahifa mavjud emas yoki o'chirilgan.</p>
      <Link to="/" className="rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground">
        Bosh sahifa
      </Link>
    </div>
  );
}
