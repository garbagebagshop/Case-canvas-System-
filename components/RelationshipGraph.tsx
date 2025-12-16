import React, { useEffect, useRef } from 'react';
import { 
  select, 
  forceSimulation, 
  forceLink, 
  forceManyBody, 
  forceCenter, 
  forceCollide, 
  drag as d3Drag, 
  Simulation, 
  SimulationNodeDatum 
} from 'd3';
import { Entity, Relationship, EntityType } from '../types';

interface RelationshipGraphProps {
  entities: Entity[];
  relationships: Relationship[];
}

const TYPE_COLORS: Record<EntityType, string> = {
  [EntityType.Person]: '#3b82f6', // blue
  [EntityType.Phone]: '#10b981', // green
  [EntityType.Vehicle]: '#f59e0b', // amber
  [EntityType.Location]: '#ef4444', // red
  [EntityType.Event]: '#8b5cf6', // violet
  [EntityType.Document]: '#6b7280', // gray
  [EntityType.Camera]: '#ec4899', // pink
  [EntityType.Account]: '#06b6d4', // cyan
};

export const RelationshipGraph: React.FC<RelationshipGraphProps> = ({ entities, relationships }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current || entities.length === 0) return;

    // Responsive width logic
    const { width: containerWidth } = containerRef.current.getBoundingClientRect();
    const width = containerWidth || 800;
    const height = 600;

    // Clear previous render
    select(svgRef.current).selectAll("*").remove();

    const svg = select(svgRef.current)
      .attr("viewBox", [0, 0, width, height])
      .style("width", "100%")
      .style("height", "100%"); // Allow CSS to control height

    // Prepare data
    const nodes = entities.map(e => ({ ...e, id: e.entity_id }));
    const links = relationships.map(r => ({ ...r, source: r.from_entity_id, target: r.to_entity_id }));

    // Simulation setup
    const simulation = forceSimulation(nodes as any)
      .force("link", forceLink(links).id((d: any) => d.id).distance(120))
      .force("charge", forceManyBody().strength(-300))
      .force("center", forceCenter(width / 2, height / 2))
      .force("collide", forceCollide().radius(40));

    // Arrow marker
    svg.append("defs").selectAll("marker")
      .data(["end"])
      .enter().append("marker")
      .attr("id", "arrow")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 28) // Pushed back a bit to not overlap circle
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("fill", "#94a3b8") // Slate 400
      .attr("d", "M0,-5L10,0L0,5");

    // Draw lines
    const link = svg.append("g")
      .attr("stroke", "#cbd5e1") // Slate 300
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke-width", 1.5)
      .attr("marker-end", "url(#arrow)");

    // Draw Labels for links background (rect for readability)
    const linkLabelBg = svg.append("g")
      .selectAll("rect")
      .data(links)
      .enter().append("rect")
      .attr("fill", "#f8fafc") // Slate 50
      .attr("rx", 4);

    // Draw Labels for links text
    const linkLabel = svg.append("g")
      .attr("class", "link-labels")
      .selectAll("text")
      .data(links)
      .enter().append("text")
      .attr("text-anchor", "middle")
      .attr("font-size", "10px")
      .attr("font-family", "Inter, sans-serif")
      .attr("fill", "#64748b") // Slate 500
      .text(d => d.relationship_type);


    // Draw nodes
    const node = svg.append("g")
      .attr("stroke", "#fff")
      .attr("stroke-width", 2)
      .selectAll("circle")
      .data(nodes)
      .join("circle")
      .attr("r", 20)
      .attr("fill", d => TYPE_COLORS[d.type] || '#ccc')
      .style("cursor", "grab")
      .call(drag(simulation) as any);

    // Icons inside nodes? (Simplified: just First letter for now or nothing)
    const nodeIcon = svg.append("g")
      .selectAll("text")
      .data(nodes)
      .join("text")
      .attr("text-anchor", "middle")
      .attr("dy", ".35em")
      .attr("fill", "white")
      .attr("font-size", "10px")
      .attr("font-weight", "bold")
      .attr("pointer-events", "none")
      .text(d => d.type[0]);

    // Node labels
    const labels = svg.append("g")
      .selectAll("text")
      .data(nodes)
      .join("text")
      .attr("dx", 0)
      .attr("dy", 35)
      .attr("text-anchor", "middle")
      .text(d => d.primary_identifier)
      .style("font-size", "11px")
      .style("font-family", "Inter, sans-serif")
      .style("font-weight", "600")
      .style("fill", "#334155") // Slate 700
      .style("pointer-events", "none")
      .call(wrap, 100); // Helper to wrap long text if needed (not implemented here but kept simpler)


    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      linkLabel
        .attr("x", (d: any) => (d.source.x + d.target.x) / 2)
        .attr("y", (d: any) => (d.source.y + d.target.y) / 2);
      
      // Update bbox for link label background
      linkLabel.each(function(d, i) {
         const bbox = (this as SVGGraphicsElement).getBBox();
         select(linkLabelBg.nodes()[i])
            .attr("x", bbox.x - 2)
            .attr("y", bbox.y - 2)
            .attr("width", bbox.width + 4)
            .attr("height", bbox.height + 4);
      });

      node
        .attr("cx", (d: any) => d.x)
        .attr("cy", (d: any) => d.y);
      
      nodeIcon
        .attr("x", (d: any) => d.x)
        .attr("y", (d: any) => d.y);

      labels
        .attr("x", (d: any) => d.x)
        .attr("y", (d: any) => d.y);
    });

    function drag(simulation: Simulation<SimulationNodeDatum, undefined>) {
      function dragstarted(event: any) {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        event.subject.fx = event.subject.x;
        event.subject.fy = event.subject.y;
        select(event.sourceEvent.target).style("cursor", "grabbing");
      }

      function dragged(event: any) {
        event.subject.fx = event.x;
        event.subject.fy = event.y;
      }

      function dragended(event: any) {
        if (!event.active) simulation.alphaTarget(0);
        event.subject.fx = null;
        event.subject.fy = null;
        select(event.sourceEvent.target).style("cursor", "grab");
      }

      return d3Drag()
        .on("start", dragstarted)
        .on("drag", dragged)
        .on("end", dragended);
    }
    
    // Simple text wrapping helper could go here if needed

    return () => {
      simulation.stop();
    };

  }, [entities, relationships]);

  return (
    <div ref={containerRef} className="w-full h-[400px] sm:h-[600px] bg-slate-50/50 relative">
      <svg ref={svgRef} className="block w-full h-full touch-action-none"></svg>
      {entities.length === 0 && (
         <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm">
            No entities to display
         </div>
      )}
    </div>
  );
};

// Helper for wrapping text in d3 (placeholder to avoid TS errors if not used)
function wrap(text: any, width: number) {
  text.each(function(this: SVGTextElement) {
    // Basic implementation or keep empty if not strictly needed for MVP
  });
}