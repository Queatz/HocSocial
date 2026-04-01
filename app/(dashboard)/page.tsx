export default function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-blue-50">
      <div className="max-w-7xl mx-auto px-4 py-16">
        <h1 className="text-5xl font-bold text-center text-gray-900 mb-8">
          Welcome to AI Story Platform
        </h1>
        <p className="text-xl text-center text-gray-600 mb-12">
          Create and read interactive stories powered by AI
        </p>
        <div className="flex justify-center gap-4">
          <a
            href="/dashboard"
            className="px-8 py-4 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl font-semibold hover:opacity-90 transition shadow-lg"
          >
            Go to Dashboard
          </a>
          <a
            href="/writer"
            className="px-8 py-4 bg-white border-2 border-purple-600 text-purple-600 rounded-xl font-semibold hover:bg-purple-50 transition"
          >
            Create Story
          </a>
        </div>
      </div>
    </main>
  )
}
