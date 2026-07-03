import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "wouter";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { ChevronDown, MapPin, Clock, Briefcase } from "lucide-react";
import { jobs } from "@/lib/jobs";

export default function Careers() {
    const [expanded, setExpanded] = useState<Record<string, boolean>>({});

    const toggle = (slug: string) =>
        setExpanded((prev) => ({ ...prev, [slug]: !prev[slug] }));

    return (
        <div className="min-h-screen bg-slate-50 font-sans">
            <Navbar />

            {/* Hero */}
            <section className="bg-white min-h-screen flex items-center justify-center text-slate-900 relative overflow-hidden py-20">
                {/* Background Image */}
                <div className="absolute inset-0 z-0">
                    <img
                        src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=2000&q=80"
                        alt="Team collaboration"
                        className="w-full h-full object-cover opacity-10"
                    />
                </div>

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
                    {/* Desktop: Left-Right Layout, Mobile: Stacked */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                        {/* Left: Hero Content */}
                        <div className="text-center lg:text-left">
                            <motion.h1
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="text-4xl md:text-6xl font-bold mb-6 tracking-tight"
                            >
                                Join the Eazytaxes Team
                            </motion.h1>
                            <motion.p
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.1 }}
                                className="text-xl md:text-2xl text-slate-600 mb-6 font-light"
                            >
                                Build a career in US tax, accounting, audit and advisory from our Nashik office, working directly on live US client engagements.
                            </motion.p>
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.15 }}
                                className="flex flex-wrap gap-3 justify-center lg:justify-start mb-10 text-sm text-slate-600"
                            >
                                <span className="inline-flex items-center gap-1.5 bg-slate-100 rounded-full px-4 py-2">
                                    <MapPin className="w-4 h-4 text-[#3FB9CB]" /> Nashik (On-site)
                                </span>
                                <span className="inline-flex items-center gap-1.5 bg-slate-100 rounded-full px-4 py-2">
                                    <Clock className="w-4 h-4 text-[#3FB9CB]" /> 2 PM – 11 PM shift
                                </span>
                            </motion.div>
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                                className="flex justify-center lg:justify-start"
                            >
                                <a href="#openings">
                                    <Button size="lg" className="bg-[#3FB9CB] text-white hover:bg-[#34a0b0] border-0 font-bold px-8 h-14 rounded-xl text-lg shadow-lg">
                                        View Openings
                                    </Button>
                                </a>
                            </motion.div>
                        </div>

                        {/* Right: Why Join Us */}
                        <div>
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ duration: 0.6 }}
                                className="text-center lg:text-left mb-8"
                            >
                                <p className="text-xs uppercase tracking-widest text-slate-400 mb-4">WHY JOIN US</p>
                                <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
                                    Why Join Eazytaxes?
                                </h2>
                            </motion.div>

                            <div className="grid grid-cols-1 gap-4">
                                {[
                                    { num: "01.", title: "International Exposure", desc: "Work directly on live US client files across tax, accounting, audit and advisory." },
                                    { num: "02.", title: "Own Real Engagements", desc: "Take ownership from day one, not just isolated tasks. Broad exposure across the whole practice." },
                                    { num: "03.", title: "Professional Growth", desc: "Support for CA, CPA and EA paths, with mentorship from senior professionals and the founder." },
                                    { num: "04.", title: "US-Aligned Shift", desc: "A 2 PM–11 PM shift at our Nashik office keeps you in sync with US clients while your mornings stay free." }
                                ].map((item, i) => (
                                    <motion.div
                                        key={i}
                                        initial={{ opacity: 0, y: 20 }}
                                        whileInView={{ opacity: 1, y: 0 }}
                                        viewport={{ once: true }}
                                        transition={{ duration: 0.4, delay: i * 0.1 }}
                                        className="p-4 bg-slate-50 rounded-2xl hover:bg-slate-100 transition-all group cursor-pointer"
                                    >
                                        <p className="text-xs text-slate-400 mb-2">{item.num}</p>
                                        <h4 className="text-sm md:text-base font-bold text-slate-900 group-hover:text-[#3FB9CB] transition-colors leading-snug mb-1">{item.title}</h4>
                                        <p className="text-xs md:text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                                    </motion.div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Open Roles */}
            <section id="openings" className="py-24 bg-slate-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="mb-16">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.6 }}
                        >
                            <p className="text-xs uppercase tracking-widest text-slate-400 mb-4">CAREERS</p>
                            <h2 className="text-4xl md:text-5xl lg:text-6xl font-black text-slate-900 mb-6 tracking-tight leading-tight max-w-3xl">Open Positions</h2>
                            <p className="text-lg text-slate-600 max-w-2xl">Join our team and help shape the future of financial services. All roles are on-site at our Nashik office, working a 2 PM – 11 PM shift.</p>
                        </motion.div>
                    </div>

                    {/* Desktop Table Header */}
                    <div className="hidden md:grid grid-cols-[2.2fr_1.2fr_1.6fr_150px] gap-6 px-6 pb-4 text-sm font-semibold text-slate-600">
                        <div>Job title</div>
                        <div>Job type</div>
                        <div>Location</div>
                        <div></div>
                    </div>

                    <div className="space-y-4">
                        {jobs.map((job) => {
                            const isOpen = !!expanded[job.slug];
                            return (
                                <div
                                    key={job.slug}
                                    className="group bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-lg transition-all duration-200 overflow-hidden"
                                >
                                    {/* Clickable header row toggles details */}
                                    <div
                                        role="button"
                                        tabIndex={0}
                                        aria-expanded={isOpen}
                                        onClick={() => toggle(job.slug)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter" || e.key === " ") {
                                                e.preventDefault();
                                                toggle(job.slug);
                                            }
                                        }}
                                        className="cursor-pointer"
                                    >
                                        {/* Desktop Layout */}
                                        <div className="hidden md:grid grid-cols-[2.2fr_1.2fr_1.6fr_150px] gap-6 items-center p-6">
                                            <div>
                                                <h3 className="text-base font-semibold text-slate-900">{job.title}</h3>
                                                <p className="text-sm text-slate-600 mt-1">
                                                    {job.experience}
                                                    {job.salary ? ` • ${job.salary}` : ""}
                                                </p>
                                            </div>
                                            <div className="text-sm text-slate-700">{job.type}</div>
                                            <div className="text-sm text-slate-700">{job.location}</div>
                                            <div className="flex items-center justify-end gap-3">
                                                <span className="text-sm font-medium text-slate-500 inline-flex items-center gap-1">
                                                    Details
                                                    <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                                                </span>
                                                <Link
                                                    href={`/careers/${job.slug}/apply`}
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="px-5 py-2.5 bg-[#3FB9CB] hover:bg-[#34a0b0] text-white font-semibold rounded-lg transition-colors whitespace-nowrap"
                                                >
                                                    Apply now
                                                </Link>
                                            </div>
                                        </div>

                                        {/* Mobile Layout */}
                                        <div className="md:hidden p-6 space-y-4">
                                            <div className="flex items-start justify-between gap-4">
                                                <h3 className="text-lg font-bold text-slate-900">{job.title}</h3>
                                                <ChevronDown className={`w-5 h-5 text-slate-400 shrink-0 mt-1 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                                            </div>
                                            <div className="space-y-2 text-sm text-slate-600">
                                                <div><span className="font-medium text-slate-700">Type:</span> {job.type}</div>
                                                <div><span className="font-medium text-slate-700">Location:</span> {job.location}</div>
                                                <div><span className="font-medium text-slate-700">Experience:</span> {job.experience}</div>
                                                {job.salary && (
                                                    <div><span className="font-medium text-slate-700">Salary:</span> {job.salary}</div>
                                                )}
                                            </div>
                                            <Link
                                                href={`/careers/${job.slug}/apply`}
                                                onClick={(e) => e.stopPropagation()}
                                                className="block w-full text-center px-6 py-3 bg-[#3FB9CB] hover:bg-[#34a0b0] text-white font-semibold rounded-lg transition-colors"
                                            >
                                                Apply now
                                            </Link>
                                        </div>
                                    </div>

                                    {/* Expandable details */}
                                    <AnimatePresence initial={false}>
                                        {isOpen && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: "auto", opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                transition={{ duration: 0.25 }}
                                                className="overflow-hidden border-t border-slate-100"
                                            >
                                                <div className="p-6 md:px-6 md:py-8 space-y-6">
                                                    <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
                                                        <span className="inline-flex items-center gap-1.5"><Briefcase className="w-4 h-4 text-[#3FB9CB]" /> {job.department}</span>
                                                        <span className="inline-flex items-center gap-1.5"><MapPin className="w-4 h-4 text-[#3FB9CB]" /> {job.location}</span>
                                                        <span className="inline-flex items-center gap-1.5"><Clock className="w-4 h-4 text-[#3FB9CB]" /> {job.timings}</span>
                                                    </div>

                                                    <p className="text-slate-700 leading-relaxed">{job.description}</p>

                                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                                        <div>
                                                            <h4 className="text-sm font-bold uppercase tracking-wide text-slate-900 mb-3">Key Responsibilities</h4>
                                                            <ul className="space-y-2">
                                                                {job.responsibilities.map((item, i) => (
                                                                    <li key={i} className="flex gap-2 text-sm text-slate-600 leading-relaxed">
                                                                        <span className="text-[#3FB9CB] mt-1">•</span>
                                                                        <span>{item}</span>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                        <div>
                                                            <h4 className="text-sm font-bold uppercase tracking-wide text-slate-900 mb-3">Requirements</h4>
                                                            <ul className="space-y-2">
                                                                {job.requirements.map((item, i) => (
                                                                    <li key={i} className="flex gap-2 text-sm text-slate-600 leading-relaxed">
                                                                        <span className="text-[#3FB9CB] mt-1">•</span>
                                                                        <span>{item}</span>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    </div>

                                                    <div className="pt-2">
                                                        <Link
                                                            href={`/careers/${job.slug}/apply`}
                                                            className="inline-flex items-center px-6 py-3 bg-[#3FB9CB] hover:bg-[#34a0b0] text-white font-semibold rounded-lg transition-colors"
                                                        >
                                                            Apply for this role
                                                        </Link>
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            );
                        })}
                    </div>
                    <div className="mt-12 text-center">
                        <p className="text-slate-600 mb-4">Don't see a role that fits?</p>
                        <Link href="/contact">
                            <Button variant="outline" className="border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white">
                                Send us your resume
                            </Button>
                        </Link>
                    </div>
                </div>
            </section>

            <Footer />
        </div>
    );
}
