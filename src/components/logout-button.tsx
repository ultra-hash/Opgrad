import { Button } from "@/components/ui/button";

/**
 * Sign-out is a plain form POST to the logout route, which clears the
 * session and 303-redirects to the landing page. No client JS involved, so
 * it works even before hydration and always server-renders the anonymous
 * header on the destination.
 */
export function LogoutButton() {
  return (
    <form action="/api/auth/logout" method="POST">
      <Button type="submit" variant="ghost" size="sm">
        Sign out
      </Button>
    </form>
  );
}