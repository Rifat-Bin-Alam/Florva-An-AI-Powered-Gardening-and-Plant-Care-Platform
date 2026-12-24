import React from 'react';
import { Link } from 'react-router-dom';
import { Sprout, ShieldCheck, Truck, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Footer() {
  const { user, isAuthenticated } = useAuth();
  const dashboardPath = user?.role === 'admin' ? '/admin' : user?.role === 'gardener' ? '/gardener' : '/customer';

  return (
    <footer className="bg-forest-950 dark:bg-night-950 text-offwhite border-t border-forest-800 dark:border-night-700 mt-16 transition-colors">
      {/* Platform Guarantees Strip */}
      <div className="border-b border-forest-800/80 dark:border-night-800 bg-forest-900/70 dark:bg-night-900/80 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-forest-800 dark:bg-night-800 flex items-center justify-center text-sage-300 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">Verified Nursery Inventory</h4>
                <p className="text-xs text-sage-200">Live stock tracking updated automatically with every order</p>
              </div>
            </div>

            <div className="flex items-center justify-center md:justify-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-forest-800 dark:bg-night-800 flex items-center justify-center text-sage-300 shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">Careful Botanical Packaging</h4>
                <p className="text-xs text-sage-200">Moisture-retaining protection for healthy specimen transit</p>
              </div>
            </div>

            <div className="flex items-center justify-center md:justify-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-forest-800 dark:bg-night-800 flex items-center justify-center text-sage-300 shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">Horticulturist Curated</h4>
                <p className="text-xs text-sage-200">Managed directly by registered Florva gardeners</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-forest flex items-center justify-center text-white">
                <Sprout className="w-4 h-4 text-sage" />
              </div>
              <span className="text-lg font-bold tracking-tight text-white">FLORVA</span>
            </div>
            <p className="text-xs text-sage-200 leading-relaxed max-w-md">
              Florva is a full-stack MERN botanical commerce platform connecting plant enthusiasts with verified horticulturists, live nursery inventory, and real-time order management.
            </p>
          </div>

          <div>
            <h5 className="text-xs font-bold uppercase tracking-wider text-sage-300 mb-3">Shop & Browse</h5>
            <ul className="space-y-2 text-xs text-sage-200">
              <li><Link to="/" className="hover:text-white transition-colors">Home</Link></li>
              <li><Link to="/products" className="hover:text-white transition-colors">Products</Link></li>
              <li><Link to="/services" className="hover:text-white transition-colors">Gardening Services</Link></li>
              <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
              <li><Link to="/cart" className="hover:text-white transition-colors">Shopping Cart</Link></li>
              {isAuthenticated && (
                <li><Link to={dashboardPath} className="hover:text-white transition-colors">Dashboard</Link></li>
              )}
            </ul>
          </div>

          <div>
            <h5 className="text-xs font-bold uppercase tracking-wider text-sage-300 mb-3">Account</h5>
            <ul className="space-y-2 text-xs text-sage-200">
              {isAuthenticated ? (
                <>
                  <li><Link to="/profile" className="hover:text-white transition-colors">My Profile</Link></li>
                  {user?.role === 'customer' && (
                    <li><Link to="/orders" className="hover:text-white transition-colors">Order History</Link></li>
                  )}
                </>
              ) : (
                <>
                  <li><Link to="/login" className="hover:text-white transition-colors">Sign In</Link></li>
                  <li><Link to="/register" className="hover:text-white transition-colors">Create Account</Link></li>
                </>
              )}
            </ul>
          </div>
        </div>

        <div className="pt-8 mt-8 border-t border-forest-900 dark:border-night-800 flex flex-col sm:flex-row items-center justify-between text-xs text-sage-300 gap-2">
          <p>© 2026 Florva Botanical Living Platform. CSE Practicum Project.</p>
          <p>MongoDB • Express.js • React • Node.js</p>
        </div>
      </div>
    </footer>
  );
}
