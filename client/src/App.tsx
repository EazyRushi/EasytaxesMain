import { lazy, Suspense } from "react";
import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import ScrollToTop from "@/components/ScrollToTop";
import RouteMeta from "@/components/RouteMeta";
import { WhatsAppFloat } from "@/components/ui/whatsapp-float";
import { AuthProvider } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";

// Page Imports
import Home from "@/pages/Home";

import TaxCompliance from "@/pages/TaxCompliance";
import Contact from "@/pages/Contact";
import Checkout from "@/pages/Checkout";
import Onboarding from "@/pages/Onboarding";
import TaxResolution from "@/pages/TaxResolution";
import AssuranceSoc2 from "@/pages/AssuranceSoc2";
import CfoAdvisory from "@/pages/CfoAdvisory";
import Valuations from "@/pages/Valuations";
import UsFormation from "@/pages/UsFormation";
import Questionnaire from "@/pages/Questionnaire";
import EazytaxesAdmin from "@/pages/EazytaxesAdmin";

import Auth from "@/pages/Auth";
import Dashboard from "@/pages/Dashboard";
import FormationHome from "@/pages/formation/FormationHome";
import GetStarted from "@/pages/formation/GetStarted";
import Recommendation from "@/pages/formation/Recommendation";

import Careers from "@/pages/Careers";
import JobApplication from "@/pages/JobApplication";
import Blog from "@/pages/Blog";
import BlogIndex from "@/pages/blog/BlogIndex";
import BlogPost from "@/pages/blog/BlogPost";
import BasicsIndex from "@/pages/blog/BasicsIndex";
import BasicsArticle from "@/pages/blog/BasicsArticle";
// The approval screen pulls in the sign-in SDK, so it loads only when opened.
const BlogReview = lazy(() => import("@/pages/blog/BlogReview"));
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import TermsOfService from "@/pages/TermsOfService";
import CookieNotice from "@/pages/CookieNotice";
import { CookieConsent } from "@/components/ui/cookie-consent";
import ProfileOnboarding from "@/pages/ProfileOnboarding";


function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />

      <Route path="/ustax" component={TaxCompliance} />
      <Route path="/contact" component={Contact} />
      <Route path="/checkout" component={Checkout} />
      <Route path="/onboarding" component={Onboarding} />
      <Route path="/tax-resolution" component={TaxResolution} />
      <Route path="/assurance-soc2" component={AssuranceSoc2} />
      <Route path="/cfo-advisory" component={CfoAdvisory} />
      <Route path="/valuations" component={Valuations} />
      <Route path="/us-formation" component={UsFormation} />
      <Route path="/questionnaire" component={Questionnaire} />
      <Route path="/EazytaxesAdmin" component={EazytaxesAdmin} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/profile-onboarding" component={ProfileOnboarding} />

      <Route path="/auth" component={Auth} />
      <Route path="/formation" component={FormationHome} />
      <Route path="/formation/get-started" component={GetStarted} />
      <Route path="/formation/recommendation" component={Recommendation} />

      <Route path="/careers" component={Careers} />
      <Route path="/careers/:jobTitle/apply" component={JobApplication} />
      <Route path="/resources" component={Blog} />
      <Route path="/blog" component={BlogIndex} />
      <Route path="/blog/:slug" component={BlogPost} />
      <Route path="/basics" component={BasicsIndex} />
      <Route path="/basics/:slug" component={BasicsArticle} />
      <Route path="/blog-review">
        <Suspense fallback={null}>
          <BlogReview />
        </Suspense>
      </Route>
      <Route path="/privacy-policy" component={PrivacyPolicy} />
      <Route path="/terms-of-service" component={TermsOfService} />
      <Route path="/cookie-notice" component={CookieNotice} />

      {/* Fallback to 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  // The chat button would cover the editor on the reviewers' screen.
  const [location] = useLocation();
  const onDesk = location.startsWith("/blog-review");
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <ScrollToTop />
          <RouteMeta />
          {!onDesk && <WhatsAppFloat />}
          <main id="main">
            <Router />
          </main>
          <CookieConsent />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
