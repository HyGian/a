#!/bin/bash

sleep 8

DASHBOARD=$(cat grafana/dashboards/firewall-dashboard.json)
curl -s -X POST http://admin:admin@localhost:3001/api/dashboards/db \
  -H "Content-Type: application/json" \
  -d "{\"dashboard\":$DASHBOARD,\"overwrite\":true}" > /dev/null
echo "Dashboard imported"
