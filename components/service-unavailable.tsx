import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/** Shown when an admin has hidden this service from customers. */
export function ServiceUnavailable({ name }: { name: string }) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <Card>
        <CardContent className="space-y-4 p-8">
          <h1 className="text-xl font-bold">{name} is not available</h1>
          <p className="text-sm text-muted-foreground">
            This service is hidden right now. Please check back later.
          </p>
          <Button asChild>
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
