import Link from 'next/link';
import { Button } from '@businessportal/ui';

export default function SignIn() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
      <div className="space-y-4 text-center">
        <h1 className="text-3xl font-bold text-foreground">Sign in</h1>
        <p className="text-muted-foreground">Sign-in arrives in Phase 1.</p>
        <Button variant="outline" asChild>
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </main>
  );
}
