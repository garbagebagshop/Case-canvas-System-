import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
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

  useEffect(() => {
    if (!svgRef.current || entities.length === 0) return;

    const width = 800;
    const height = 600;

    // Clear previous render
    d3.select(svgRef.current).selectAll("*").remove();

    const svg = d3.select(svgRef.current)
      .attr("viewBox", [0, 0, width, height])
      .style("max-width", "100%")
      .style("height", "auto");

    // Prepare data
    const nodes = entities.map(e => ({ ...e, id: e.entity_id }));
    const links = relationships.map(r => ({ ...r, source: r.from_entity_id, target: r.to_entity_id }));

    // Simulation setup
    const simulation = d3.forceSimulation(nodes as any)
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(150))
      .force("charge", d3.forceManyBody().strength(-400))
      .force("center", d3.forceCenter(width / 2, height / 2));

    // Arrow marker
    svg.append("defs").selectAll("marker")
      .data(["end"])
      .enter().append("marker")
      .attr("id", "arrow")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 25)
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("fill", "#999")
      .attr("d", "M0,-5L10,0L0,5");

    // Draw lines
    const link = svg.append("g")
      .attr("stroke", "#999")
      .attr("stroke-opacity", 0.6)
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke-width", 2)
      .attr("marker-end", "url(#arrow)");

    // Draw Labels for links
    const linkLabel = svg.append("g")
      .attr("class", "link-labels")
      .selectAll("text")
      .data(links)
      .enter().append("text")
      .attr("text-anchor", "middle")
      .attr("font-size", "10px")
      .attr("fill", "#666")
      .text(d => d.relationship_type);


    // Draw nodes
    const node = svg.append("g")
      .attr("stroke", "#fff")
      .attr("stroke-width", 1.5)
      .selectAll("circle")
      .data(nodes)
      .join("circle")
      .attr("r", 15)
      .attr("fill", d => TYPE_COLORS[d.type] || '#ccc')
      .call(drag(simulation) as any);

    // Node titles
    const title = node.append("title")
      .text(d => `${d.type}: ${d.primary_identifier}`);

    // Node labels
    const labels = svg.append("g")
      .selectAll("text")
      .data(nodes)
      .join("text")
      .attr("dx", 18)
      .attr("dy", 4)
      .text(d => d.primary_identifier)
      .style("font-size", "12px")
      .style("font-weight", "bold")
      .style("fill", "#333");


    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      linkLabel
        .attr("x", (d: any) => (d.source.x + d.target.x) / 2)
        .attr("y", (d: any) => (d.source.y + d.target.y) / 2);

      node
        .attr("cx", (d: any) => d.x)
        .attr("cy", (d: any) => d.y);
      
      labels
        .attr("x", (d: any) => d.x)
        .attr("y", (d: any) => d.y);
    });

    function drag(simulation: d3.Simulation<d3.SimulationNodeDatum, undefined>) {
      function dragstarted(event: any) {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        event.subject.fx = event.subject.x;
        event.subject.fy = event.subject.y;
      }

      function dragged(event: any) {
        event.subject.fx = event.x;
        event.subject.fy = event.y;
      }

      function dragended(event: any) {
        if (!event.active) simulation.alphaTarget(0);
        event.subject.fx = null;
        event.subject.fy = null;
      }

      return d3.drag()
        .on("start", dragstarted)
        .on("drag", dragged)
        .on("end", dragended);
    }

    return () => {
      simulation.stop();
    };

  }, [entities, relationships]);

  return (
    <div className="border border-slate-200 rounded-lg bg-slate-50 overflow-hidden shadow-sm">
      <svg ref={svgRef} className="w-full h-[600px] cursor-move"></svg>
    </div>
  );
};