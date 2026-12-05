import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white dark:bg-black text-gray-900 dark:text-white p-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/zenx-logo.png" alt="ZenX Tube Logo" className="w-16 h-16 mb-5 rounded-2xl" />
      <h2 className="text-2xl font-bold mb-2">Halaman Tidak Ditemukan</h2>
      <p className="text-gray-500 dark:text-gray-400 mb-6 text-sm text-center max-w-sm">
        Halaman atau video yang Anda cari mungkin telah dipindahkan atau tidak tersedia di ZenX Tube.
      </p>
      <Link
        href="/"
        className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-xl transition"
      >
        Kembali ke Beranda
      </Link>
    </div>
  );
}
