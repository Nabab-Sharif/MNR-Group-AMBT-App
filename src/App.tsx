import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { ThemeProvider } from "@/contexts/ThemeContext";
import Home from "./pages/Home";
import Admin from "./pages/Admin";
import GroupDetail from "./pages/GroupDetail";
import PlayerProfilePage from "./pages/PlayerProfilePage";
import TeamDetail from "./pages/TeamDetail";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const AppRoutes = () => {
  const { pathname } = useLocation();
  const pagePadding = pathname === "/" || pathname === "/admin" ? "" : "px-4 md:px-8 lg:px-8";

  return (
    <div className={`min-h-screen flex flex-col ${pagePadding}`}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/group/:groupName" element={<GroupDetail />} />
        <Route path="/team/:groupName/:teamName" element={<TeamDetail />} />
        <Route path="/player/:playerName" element={<PlayerProfilePage />} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
};

const App = () => (
  <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
