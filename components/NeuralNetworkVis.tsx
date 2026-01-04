
import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { NeuralNode, NeuralLink } from '../types';

interface Props {
  isActive: boolean;
}

const NeuralNetworkVis: React.FC<Props> = ({ isActive }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const nodes: NeuralNode[] = [];
    const links: NeuralLink[] = [];
    const layers = 6;
    const nodesPerLayer = 8;

    for (let i = 0; i < layers; i++) {
      for (let j = 0; j < nodesPerLayer; j++) {
        nodes.push({
          id: `l${i}n${j}`,
          group: i
        });
        
        if (i < layers - 1) {
          for (let k = 0; k < nodesPerLayer; k++) {
            if (Math.random() > 0.7) {
              links.push({
                source: `l${i}n${j}`,
                target: `l${i+1}n${k}`,
                value: Math.random()
              });
            }
          }
        }
      }
    }

    // Unified cyan/indigo color palette
    const color = '#06b6d4'; 

    const simulation = d3.forceSimulation(nodes as any)
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(150))
      .force("charge", d3.forceManyBody().strength(-200))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("x", d3.forceX().x((d: any) => (d.group * (width / (layers + 1))) + (width / (layers + 1))).strength(1));

    const link = svg.append("g")
      .attr("stroke-opacity", 0.1)
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke", color)
      .attr("stroke-width", (d) => Math.sqrt(d.value) * 1.5);

    const node = svg.append("g")
      .selectAll("circle")
      .data(nodes)
      .join("circle")
      .attr("r", 3)
      .attr("fill", color)
      .attr("filter", "blur(1px)")
      .attr("opacity", 0.4);

    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      node
        .attr("cx", (d: any) => d.x)
        .attr("cy", (d: any) => d.y);
    });

    const pulse = () => {
      if (!isActive) return;
      
      const randomNodes = d3.selectAll("circle")
        .filter(() => Math.random() > 0.8);

      randomNodes
        .transition()
        .duration(1500)
        .attr("r", 6)
        .attr("opacity", 0.8)
        .transition()
        .duration(1500)
        .attr("r", 3)
        .attr("opacity", 0.4)
        .on("end", pulse);
    };

    pulse();

    const handleResize = () => {
      svg.attr("width", window.innerWidth).attr("height", window.innerHeight);
      simulation.force("center", d3.forceCenter(window.innerWidth / 2, window.innerHeight / 2)).alpha(0.3).restart();
    };

    window.addEventListener('resize', handleResize);
    return () => {
      simulation.stop();
      window.removeEventListener('resize', handleResize);
    };
  }, [isActive]);

  return (
    <svg 
      ref={svgRef} 
      className="fixed inset-0 pointer-events-none z-0"
      width="100%"
      height="100%"
    />
  );
};

export default NeuralNetworkVis;
