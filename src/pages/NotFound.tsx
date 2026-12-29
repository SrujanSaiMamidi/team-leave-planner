import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const NotFound = () => {
  return (
    <PageContainer className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md text-center">
        <CardContent className="space-y-4 p-8">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">404</p>
          <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
          <p className="text-sm text-muted-foreground">
            The page you requested does not exist or is not available for your role.
          </p>
          <Button asChild>
            <Link to="/">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Return home
            </Link>
          </Button>
        </CardContent>
      </Card>
    </PageContainer>
  );
};

export default NotFound;
