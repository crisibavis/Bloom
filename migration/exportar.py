"""Exporta datos de trabajo del contenedor PostgreSQL original a un JSON privado."""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess

TABLES = """settings profiles preferences areas subareas action_types action_series actions action_areas
action_subareas action_relations action_tags tags planning_events planning_imports planning_import_rows
tasks task_dependencies task_templates task_template_items task_events strategies objective_catalog
objectives objective_scopes objective_kpis action_objectives ideas kpis action_indicators indicator_readings
measurement_flags results commercial_references action_references comments documents presentation_templates
presentations slides presentation_versions""".split()

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("destino", type=Path, help="Archivo JSON nuevo, fuera de cualquier carpeta de publicación.")
parser.add_argument("--contenedor", default="bloom-db-1")
parser.add_argument("--usuario", default="bloom_owner")
parser.add_argument("--base", default="bloom")
args = parser.parse_args()
parts = [f"'{table}', coalesce((SELECT jsonb_agg(to_jsonb(row_data)) FROM bloom.{table} row_data), '[]'::jsonb)" for table in TABLES]
query = "SELECT jsonb_build_object(" + ", ".join(parts) + ");"
command = ["docker", "exec", "-i", args.contenedor, "psql", "-XqAt", "-v", "ON_ERROR_STOP=1",
           "-U", args.usuario, "-d", args.base]
snapshot = {"format": "bloom-workspace", "version": 1,
            "createdAt": datetime.now(timezone.utc).isoformat(),
            "tables": json.loads(subprocess.check_output(command, input=query, text=True))}
fd = os.open(args.destino, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
with os.fdopen(fd, "w", encoding="utf-8") as file:
    json.dump(snapshot, file, ensure_ascii=False, indent=2)
print("Acciones:", len(snapshot["tables"]["actions"]), "| Tareas:", len(snapshot["tables"]["tasks"]))
