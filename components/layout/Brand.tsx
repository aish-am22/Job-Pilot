import Image from "next/image";
import Link from "next/link";

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="JobPilot home">
      <Image src="/logo.png" width={140} height={48} alt="JobPilot" />
    </Link>
  );
}
